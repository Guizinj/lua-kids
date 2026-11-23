/** Prepara somente o Docker Lua Kids. Segredo dedicado é gerado e guardado dentro do banco. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('./apoio/supabase-local.cjs');
async function configurar({ pausar = false, preservarPausa = false } = {}) {
  obterAmbienteLocal();
  const existe = JSON.parse(executarSqlLocal("select to_regclass('privado.configuracao_coleta_comprovantes') is not null preparada", { somenteLeitura: true })).rows[0].preparada;
  if (!existe) return { preparada: false };
  // Conferir o trabalhador após instalação/reinício. Não muda parâmetros do PostgreSQL.
  executarSqlLocal('do $$ begin begin perform net.check_worker_is_up(); exception when others then perform net.worker_restart(); end; end $$;');
  if (pausar) {
    executarSqlLocal("do $$ begin update privado.configuracao_coleta_comprovantes set ativa=false where unica; perform cron.alter_job((select jobid from cron.job where jobname='lua-kids-limpar-comprovantes'),active:=false); end $$;");
    return { preparada: true, ativa: false };
  }
  const atual = JSON.parse(executarSqlLocal('select ativa from privado.configuracao_coleta_comprovantes where unica', { somenteLeitura: true })).rows[0];
  const reativar = !preservarPausa || atual?.ativa !== false;
  const nomes = execFileSync('docker', ['ps', '--format', '{{.Names}}'], { encoding: 'utf8', windowsHide: true })
    .trim().split(/\r?\n/).filter(n => /^supabase-lua-kids-functions-/.test(n));
  assert.equal(nomes.length, 1, 'Conferir o contêiner de funções da Lua Kids.');
  const dados = JSON.parse(execFileSync('docker', ['inspect', nomes[0]], { encoding: 'utf8', windowsHide: true }))[0];
  const porta = dados.NetworkSettings.Ports['9000/tcp']?.find(p => p.HostIp === '127.0.0.1')?.HostPort;
  const ip = dados.NetworkSettings.Networks.bridge?.IPAddress;
  assert.match(porta || '', /^\d+$/);
  assert.match(ip || '', /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/);
  let caminho;
  for (const candidato of ['/limpeza-comprovantes', '/functions/v1/limpeza-comprovantes']) {
    const resposta = await fetch('http://127.0.0.1:' + porta + candidato, { method: 'POST', signal: AbortSignal.timeout(10000) });
    if (resposta.status === 401 && (await resposta.json().catch(() => ({}))).tarefa === 'coleta-comprovantes') { caminho = candidato; break; }
  }
  assert.ok(caminho, 'A função de limpeza precisa estar carregada no Docker. Pare/inicie a pilha sem remover dados.');
  // A CLI experimental muda o IP/porta interna ao recriar serviços; refaz a URL a cada início.
  const urlInterna = 'http://' + ip + ':9000' + caminho;
  executarSqlLocal(`do $configurar$ declare v_segredo uuid; begin
    select segredo_id into v_segredo from privado.configuracao_coleta_comprovantes where unica;
    if v_segredo is null then
      select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'lua_kids_coleta_comprovantes','Token dedicado da tarefa local; nunca publicar.') into v_segredo;
    end if;
    insert into privado.configuracao_coleta_comprovantes(unica,url_funcao,segredo_id,ativa)
      values(true,${sql(urlInterna)},v_segredo,${reativar})
      on conflict(unica) do update set url_funcao=excluded.url_funcao,ativa=excluded.ativa;
    perform cron.alter_job((select jobid from cron.job where jobname='lua-kids-limpar-comprovantes'),active:=${reativar});
  end $configurar$;`);
  return { preparada: true, ativa: reativar };
}
module.exports = { configurar };
if (require.main === module) configurar({ pausar: process.argv.includes('--pausar') })
  .then(r => console.log(r.preparada ? r.ativa ? 'Limpeza local configurada a cada 15 minutos. Segredo somente no Vault; nenhuma operação online.' : 'Limpeza periódica local pausada.' : 'Aplique primeiro a migração local de limpeza.'))
  .catch(() => { console.error('Não foi possível configurar a limpeza local. Confira Docker, migração e função; nenhum segredo é exibido.'); process.exitCode = 1; });

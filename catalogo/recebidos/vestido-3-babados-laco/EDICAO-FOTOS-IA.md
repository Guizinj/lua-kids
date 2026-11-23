# Vestido 3 babados + laço · fotos individuais

Em 19/11/2026, a pedido do usuário, a ferramenta integrada **image_gen** editou a colagem original em duas fotografias individuais. Foi recomposto o cenário ao redor de cada modelo; não houve apenas recorte dos painéis. A foto off original permanece como capa.

- Originais preservados: `fotos/verde-e-vermelho.jpg` e `fotos/off.jpg`.
- Derivadas: `fotos/vermelho-editado-ia.png` e `fotos/verde-editado-ia.png`.
- Ordem da galeria: off (0), vermelho (1), verde (2).
- Destino: arquivos deste projeto e catálogo no Supabase **local/Docker**, sem publicação online.
- A edição por IA pode apresentar pequenas diferenças em relação ao original. A conferência visual verifica enquadramento e características aparentes, sem garantir reprodução exata do tecido ou da tonalidade física. As informações comerciais continuam sendo as fornecidas pelo usuário.

## Instrução final para a foto vermelha

```text
Use case: identity-preserve.
Asset type: edited fashion product photo for an existing children's clothing store carousel.
Input images: Image 1 (verde-e-vermelho.jpg) is the EDIT TARGET, a two-panel collage. Image 2 (off.jpg) is ONLY a supporting reference for centered full-body framing and the same studio setting; do not make an off-white dress.
Primary request: Produce ONE individual portrait photograph of ONLY THE GIRL IN THE RED DRESS FROM THE LEFT PANEL OF IMAGE 1. Professionally recompose and outpaint that source photo into a complete standalone catalogue image, rather than simply cropping the left panel. Remove the collage divider and the green-dress panel entirely.
Composition/framing: portrait approximately 4:5, single girl centered, full body from hair to both sneakers visible, generous breathing room above the head and below the shoes. All of the flared red skirt and both arms must remain fully visible with room on either side, even inside a central 8:9 catalogue card crop. Natural continuous studio scene to all four edges, with no letterboxing, padding bars or artificial blur borders.
Scene/backdrop: naturally extend the original peach-pink studio floor/wall, cream rounded arch, striped circular panel, mint low cylinder and white low cylinder. Preserve coherent geometry, perspective, soft light and realistic contact shadows, matching the reference set. Rebalance the existing scenery around the centered subject, adding no new props.
Constraints/invariants: preserve the original girl's identity, facial features, smile, age, hairstyle, exact pose, body proportions, hands, pink bracelet and white sneakers. Preserve the RED DRESS as the actual merchandise: same vivid red shade, tailoring fabric texture, square neckline, shoulder straps, large chest bow, exactly three gathered skirt tiers, seams, hem, length and natural folds. Do not redesign, recolor or beautify the garment or face. No second person, no leftover limbs, no collage, no white divider, no duplicated background fragments, no text, logo or watermark. Photorealistic professional catalogue editing, faithful to the supplied product.
```

## Instrução final para a foto verde

```text
Use case: identity-preserve.
Asset type: edited fashion product photo for an existing children's clothing store carousel.
Input images: Image 1 (verde-e-vermelho.jpg) is the EDIT TARGET, a two-panel collage. Image 2 (off.jpg) is ONLY a supporting reference for centered full-body framing and the same studio setting; do not make an off-white dress.
Primary request: Produce ONE individual portrait photograph of ONLY THE GIRL IN THE DEEP GREEN DRESS FROM THE RIGHT PANEL OF IMAGE 1. Professionally recompose and outpaint that source photo into a complete standalone catalogue image, rather than simply cropping the right panel. Remove the collage divider and the red-dress panel entirely.
Composition/framing: portrait approximately 4:5, single girl centered, full body from hair to both sneakers visible, generous breathing room above the head and below the shoes. All of the flared green skirt and both arms must remain fully visible with room on either side, even inside a central 8:9 catalogue card crop. Natural continuous studio scene to all four edges, with no letterboxing, padding bars or artificial blur borders.
Scene/backdrop: naturally extend the original peach-pink studio floor/wall, cream rounded arch, striped circular panel, mint low cylinder and white low cylinder. Preserve coherent geometry, perspective, soft light and realistic contact shadows, matching the reference set. Rebalance the existing scenery around the centered subject, adding no new props.
Constraints/invariants: preserve the original girl's identity, facial features, smile, age, hairstyle, exact pose, body proportions, hands, pink bracelet and white sneakers. Preserve the GREEN DRESS as the actual merchandise: same deep emerald green shade, tailoring fabric texture, square neckline, shoulder straps, large chest bow, exactly three gathered skirt tiers, seams, hem, length and natural folds. Do not redesign, recolor or beautify the garment or face. No second person, no leftover limbs, no collage, no white divider, no duplicated background fragments, no text, logo or watermark. Photorealistic professional catalogue editing, faithful to the supplied product.
```


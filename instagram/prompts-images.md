# Recette des prompts d'images (Gemini via Composio)

Objectif : des images qui ressemblent à de vraies photos, dans l'ambiance du compte (lumière chaude, ombres bleu nuit).
Gemini (compte instantané) n'accepte que les réglages par défaut : image carrée 1024 × 1024, environ 0,034 $.

## Modèle
```
Candid documentary photograph, photorealistic, not an illustration, not CGI.
<SCÈNE : qui (âge, allure, vêtements), ce qu'il fait, son expression, où, avec quels objets du quotidien>.
<LUMIÈRE : warm lamp light / candlelight mixed with cool blue evening window light>.
Shot on a full-frame camera, 35mm lens, f/1.8, shallow depth of field,
natural skin texture with pores and slight imperfections, realistic fabric wrinkles,
subtle film grain, true-to-life colors, editorial magazine photography.
No text, no letters, no logos, no brand names, no watermark.
```

## Ce qui rend l'image réaliste
- **Dire que c'est une photo** et pas une illustration : « candid documentary photograph, photorealistic, not CGI ».
- **Décrire une scène banale et précise** : âge, vêtements ordinaires, objets un peu en désordre. Le « trop parfait » fait faux.
- **Donner des réglages d'appareil** : 35 mm, grande ouverture (f/1.8), faible profondeur de champ.
- **Demander les imperfections** : grain de peau, plis des vêtements, léger grain photo.
- **Une seule action, une seule émotion** par image : plus c'est simple, plus c'est crédible.
- **Interdire le texte et les marques** : sinon Gemini invente des affiches de groupes ou des logos réels.

## Pour les concepts abstraits
Photographier un **vrai objet** en studio plutôt qu'une illustration :
« Studio product photograph, photorealistic: an old brass balance scale on a dark wooden table… »

## Cadrage dans les slides
L'image est carrée : le haut de la slide (environ 60 %) montre l'image, le texte est en bas.
Placer le sujet principal dans la moitié haute de l'image.

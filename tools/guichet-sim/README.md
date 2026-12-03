# Guichet SIM

Outil de comptoir pour enregistrer vite les clients Lycamobile
(https://www.lycamobile.fr/fr/registration/).

Ouvrir `index.html` dans Chrome ou Edge. Aucun serveur, aucune installation.

## Ce que fait l'outil

- Saisie rapide avec mise en forme automatique : NOM en majuscules, date `jj/mm/aaaa`,
  numéro `07 xx xx xx xx`, ICCID groupé par 4 avec contrôle de la clé (Luhn).
- Lecture de la MRZ (passeport, nouvelle CNI, ancienne CNI, titre de séjour) :
  nom, prénom, naissance, sexe, nationalité, n° et expiration remplis d'un coup.
- Alertes : pièce expirée, client mineur, e-mail mal tapé (`gmial.com` → `gmail.com`).
- Code postal → ville (API publique geo.api.gouv.fr).
- Fiche à droite : un clic copie une valeur.
- Favori **⚡ Remplir Lyca** : remplit le formulaire du site Lyca à partir de la fiche copiée.
- Raccourcis : `Ctrl+Entrée` copie la fiche, `Alt+N` termine le client et vide la fiche.

## Données personnelles

Rien n'est envoyé ailleurs. Le brouillon est gardé dans l'onglet (sessionStorage) et
disparaît à sa fermeture. La liste du jour ne garde que le nom, l'initiale et les
4 derniers chiffres, et peut être désactivée.

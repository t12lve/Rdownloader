RDownloader 1.0.0 — Kit d'installation Windows rapide & léger
====================================================================

Contenu :
- RDownloader-Setup.cmd  : Lanceur double-clic (élévation UAC automatique)
- RDownloader-Setup.ps1  : Installe dans C:\Program Files\RDownloader, crée
                           les raccourcis Menu Démarrer & Bureau avec le logo
                           rdownloader.ico, associe .dlc/.crawljob/.meta4 et
                           enregistre le désinstalleur classique dans Windows
                           (Paramètres > Applications / Panneau de configuration).
- rdownloader.ico        : Icône multi-résolution (16 à 256 px) du logo RDownloader.
- rdownloader.nsi        : Script NSIS LZMA solide pour générer un .exe unique
                           d'environ 3,8 Mo avec makensis.
- build-installer.ps1    : Script PowerShell de compilation Cargo + NSIS en 1 commande.

Désinstallation classique :
  Paramètres Windows > Applications > RDownloader > Désinstaller
  ou directement : C:\Program Files\RDownloader\Uninstall.cmd

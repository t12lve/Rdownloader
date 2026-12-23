BloodDownloader 2.1.0 — Kit d'installation Windows rapide & léger
======================================================================

Contenu :
- BloodDownloader-Setup.cmd  : Lanceur double-clic (élévation UAC automatique)
- BloodDownloader-Setup.ps1  : Installe dans C:\Program Files\BloodDownloader, crée
                               les raccourcis Menu Démarrer & Bureau avec l'icône
                               blooddownloader.ico, associe .dlc/.crawljob/.meta4 et
                               enregistre le désinstalleur classique dans Windows
                               (Paramètres > Applications / Panneau de configuration).
- blooddownloader.ico        : Icône multi-résolution (16 à 256 px) BloodDownloader.
- blooddownloader.nsi        : Script NSIS LZMA solide pour générer un .exe unique
                               avec makensis.
- build-installer.ps1        : Script PowerShell de compilation Blood + NSIS.

Désinstallation classique :
  Paramètres Windows > Applications > BloodDownloader > Désinstaller
  ou directement : C:\Program Files\BloodDownloader\Uninstall.cmd

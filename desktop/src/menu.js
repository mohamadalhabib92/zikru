/** Menus natifs macOS (rôles système). Aucune commande n'efface les données de Zikru. */
function menuTemplate() {
  return [
    { role: 'appMenu' },
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ];
}

module.exports = { menuTemplate };

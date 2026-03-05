var Service = require('node-windows').Service;

var svc = new Service({
  name: 'Aluminios Turnos Frontend',
  script: 'C:\\AluminiosTurnos\\frontend\\server-frontend.js'
});

svc.on('uninstall', function() {
  console.log('✅ Servicio Frontend desinstalado');
});

svc.uninstall();
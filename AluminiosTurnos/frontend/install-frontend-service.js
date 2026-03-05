var Service = require('node-windows').Service;

var svc = new Service({
  name: 'Aluminios Turnos Frontend',
  description: 'Frontend del sistema de turnos para Aluminios del Uruguay',
  script: 'C:\\AluminiosTurnos\\frontend\\server-frontend.js',
  nodeOptions: [
    '--harmony',
    '--max_old_space_size=2048'
  ],
  env: [
    {
      name: "NODE_ENV",
      value: "production"
    }
  ]
});

svc.on('install', function() {
  console.log('✅ Servicio Frontend instalado correctamente!');
  console.log('Iniciando servicio...');
  svc.start();
});

svc.on('start', function() {
  console.log('✅ Servicio Frontend iniciado!');
  console.log('El frontend ahora se ejecuta en segundo plano.');
});

svc.on('alreadyinstalled', function() {
  console.log('⚠️  El servicio ya está instalado.');
  console.log('Para reinstalar, primero desinstálalo.');
});

console.log('Instalando servicio Frontend...');
svc.install();
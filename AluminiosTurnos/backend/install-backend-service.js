var Service = require('node-windows').Service;

var svc = new Service({
  name: 'Aluminios Turnos Backend',
  description: 'Backend del sistema de turnos para Aluminios del Uruguay',
  script: 'C:\\AluminiosTurnos\\backend\\server.js',
  nodeOptions: [
    '--harmony',
    '--max_old_space_size=4096'
  ],
  env: [
    {
      name: "NODE_ENV",
      value: "production"
    }
  ]
});

svc.on('install', function() {
  console.log('✅ Servicio Backend instalado correctamente!');
  console.log('Iniciando servicio...');
  svc.start();
});

svc.on('start', function() {
  console.log('✅ Servicio Backend iniciado!');
  console.log('El backend ahora se ejecuta en segundo plano.');
});

svc.on('alreadyinstalled', function() {
  console.log('⚠️  El servicio ya está instalado.');
});

console.log('Instalando servicio Backend...');
svc.install();
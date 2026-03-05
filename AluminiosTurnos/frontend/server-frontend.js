const { exec } = require('child_process');
const path = require('path');

const PORT = process.env.PORT || 3000;
const buildPath = path.join(__dirname, 'build');

console.log('═══════════════════════════════════════════');
console.log('🎨 Iniciando Frontend servidor...');
console.log('═══════════════════════════════════════════');

// Usar serve para servir la aplicación
const server = exec(`npx serve -s "${buildPath}" -l ${PORT}`, (error, stdout, stderr) => {
  if (error) {
    console.error(`Error: ${error.message}`);
    return;
  }
  if (stderr) {
    console.error(`Error: ${stderr}`);
    return;
  }
  console.log(stdout);
});

server.stdout.on('data', (data) => {
  console.log(data.toString());
});

server.stderr.on('data', (data) => {
  console.error(data.toString());
});

console.log('✅ Servidor iniciado en puerto ' + PORT);
require('dotenv').config();
const app = require('./src/app');

// Initialize Redis (non-blocking)
require('./src/config/redis');

// Initialize WhatsApp Client (persistent)
const whatsappService = require('./src/services/whatsappService');
whatsappService.initialize();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`\n🚀 POS Backend Server running on port ${PORT}`);
  console.log(`📋 API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`💚 Health:   http://localhost:${PORT}/health`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
  process.exit(1);
});

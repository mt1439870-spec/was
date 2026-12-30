const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Lista de bots conectados
const bots = new Map();

io.on('connection', (socket) => {
  console.log('Nueva conexión:', socket.id);

  // BOT se registra
  socket.on('bot:register', (data) => {
    const botId = data.botId || socket.id;
    const botInfo = {
      id: botId,
      name: data.name || `Bot-${botId.slice(0, 5)}`,
      hasScript: data.hasScript === true,
      lastSeen: Date.now(),
      socketId: socket.id
    };

    bots.set(botId, botInfo);
    socket.botId = botId;

    console.log(`Bot registrado: ${botInfo.name} | Script: ${botInfo.hasScript}`);
    io.emit('bots:update', Array.from(bots.values()));
  });

  // BOT manda log / respuesta
  socket.on('bot:log', (data) => {
    io.emit('gui:log', {
      botId: data.botId || socket.botId,
      message: data.message,
      type: data.type || 'info',
      time: new Date().toLocaleTimeString()
    });
  });

  // GUI manda un comando
  socket.on('gui:command', (data) => {
    const { botId, command } = data;

    if (!command) return;

    if (botId === 'all') {
      io.emit('bot:command', { command });
      io.emit('gui:log', {
        botId: 'SISTEMA',
        message: `Comando enviado a TODOS: ${command}`,
        type: 'system',
        time: new Date().toLocaleTimeString()
      });
    } else {
      const bot = bots.get(botId);
      if (bot) {
        io.to(bot.socketId).emit('bot:command', { command });
        io.emit('gui:log', {
          botId: 'SISTEMA',
          message: `Comando enviado a ${bot.name}: ${command}`,
          type: 'system',
          time: new Date().toLocaleTimeString()
        });
      }
    }
  });

  // GUI pide la lista de bots
  socket.on('gui:getBots', () => {
    socket.emit('bots:update', Array.from(bots.values()));
  });

  // Desconexión
  socket.on('disconnect', () => {
    if (socket.botId) {
      bots.delete(socket.botId);
      console.log(`Bot desconectado: ${socket.botId}`);
      io.emit('bots:update', Array.from(bots.values()));
    }
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(
    `Server listening on port ${PORT}`);
});

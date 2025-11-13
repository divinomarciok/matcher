const amqp = require('amqplib');
const logger = require('../src/logging');
const ProductProcessor = require('../src/product-processor');

// Mock do logger para espionar as chamadas
jest.mock('../src/logging', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

// Mock do ProductProcessor para isolar o teste do consumer
jest.mock('../src/product-processor', () => ({
  process: jest.fn(),
}));

module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\.js$': 'babel-jest',
  },
  // Garante que o Jest não ignore arquivos dentro de src/
  transformIgnorePatterns: [
    '/node_modules/(?!(@babel/runtime|other-module-to-transform))',
  ],
  // Mapeia módulos para mocks, se necessário
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // Cobertura de código
  collectCoverage: true,
  setupFiles: ['<rootDir>/tests/setup.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/logging.js', // Excluir o arquivo de logging da cobertura
  ],
  coverageDirectory: 'coverage',
};

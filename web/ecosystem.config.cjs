
module.exports = {
  apps: [
    {
      name: 'hongta-laconic-web',
      script: './node_modules/serve/build/main.js',
      args: '-s dist -l 4999',

      instances: 'max',
      exec_mode: 'cluster',

      autorestart: true,
      watch: false,
      max_memory_restart: '1G',

      env: {
        NODE_ENV: 'production',
      }
    }
  ]
};

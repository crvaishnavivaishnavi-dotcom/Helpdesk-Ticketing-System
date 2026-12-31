import app from './app.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing in .env. Server not started.');
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Swagger docs at http://localhost:${PORT}/api-docs`);
});

// hello world//
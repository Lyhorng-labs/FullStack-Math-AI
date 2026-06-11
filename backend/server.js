require("dotenv").config();
const express = require('express');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

const aiRoutes = require('./routes/aiRoutes');
const adminRoutes = require('./routes/adminRoutes');

const PORT = process.env.PORT;

const app = express(); 
app.set('trust proxy', 1); // trust ONE proxy (e.g. Render's load balancer) so req.ip is the real client IP
app.get('/ping', (req, res) => {
  res.status(200).send('pong');
});
app.use(cors({
  origin: 'https://fullstack-math-ai.pages.dev',
  methods: ['GET', 'POST', 'PATCH'],
  credentials: true

}));

app.use(express.json()); // work as a translator by intercept, check, translate, attach

const aiRateLimit= rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    error: "You are generating exercises too quickly. Please take a break and try again"
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/ai", aiRateLimit, aiRoutes);
app.use("/api/admin", adminRoutes);

app.listen(PORT, () => {
  console.log(`server is running on port ${PORT}`);
});

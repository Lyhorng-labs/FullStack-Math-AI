require("dotenv").config();
const express = require('express');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

const aiRoutes = require('./routes/aiRoutes');
const adminRoutes = require('./routes/adminRoutes');

const PORT = process.env.PORT;

const app = express(); 
app.set('trust proxy', true); // so req.ip tell express to reads the real client IP behind a proxy
app.use(cors());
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

require("dotenv").config();
const express = require('express');
const cors = require('cors');

const aiRoutes = require('./routes/aiRoutes');
const adminRoutes = require('./routes/adminRoutes');

const PORT = process.env.PORT;

const app = express();
app.use(cors());
app.use(express.json()); // work as a translator by intercept, check, translate, attach

app.use("/", aiRoutes);
app.use("/", adminRoutes);

app.listen(PORT, () => {
  console.log(`server is running on port ${PORT}`);
});

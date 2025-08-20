// --- Imports ---
const express = require("express"); // Corrected typo here
const cors = require("cors");
const bodyParser = require("body-parser");
const { connectDB } = require("./db");
const userRouter = require("./routes/index"); // make sure path is correct

const app = express();

// --- Middlewares ---
app.use(cors());
// Note: body-parser.json() and express.json() do the same thing.
// If you are using a modern version of Express (4.16+), you can use
// express.json() directly and don't need body-parser.
// For now, this is fine, but it's good to know!
app.use(bodyParser.json());

// --- Routes ---
// The signin and signup routes will be accessed at /api/v1/user/signin
// and /api/v1/user/signup, respectively.
app.use("/api/v1/", userRouter);

// --- Database Connection ---
connectDB();

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});

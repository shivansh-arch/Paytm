const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const zod = require("zod");
require("dotenv").config(); // load .env

// DB models
const { User, Account } = require("../db");

// Middleware
const { authMiddleware } = require("../middleware");

// Google Sign-In setup
const { OAuth2Client } = require("google-auth-library");
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const client = new OAuth2Client(CLIENT_ID);

// Zod schema for updates
const updateBody = zod.object({
  firstName: zod.string().optional(),
  lastName: zod.string().optional(),
  password: zod.string().optional(),
});

const router = express.Router();

/* ----------------- GET LOGGED-IN USER DETAILS (NEW) ----------------- */
/**
 * @route   GET /api/v1/user/me
 * @desc    Get details of the currently authenticated user
 * @access  Private
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.userId; // `authMiddleware` should add this to the request object

    const user = await User.findById(userId).select("-password -__v"); // Exclude sensitive fields
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      _id: user._id,
      picture: user.picture, 
    });

  } catch (error) {
    console.error("Error fetching user details:", error);
    res.status(500).json({ message: "Server error" });
  }
});


/* ----------------- SIGNUP ----------------- */
router.post("/signup", async (req, res) => {
  try {
    const { firstName, lastName, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ message: "Email already exists ❌" });

    const newUser = new User({ firstName, lastName, email, password });
    await newUser.save();

    const initialBalance = Math.floor(Math.random() * 1000) + 1;
    const newAccount = new Account({ userId: newUser._id, balance: initialBalance });
    await newAccount.save();

    res.status(201).json({
      message: "User registered successfully ✅",
      account: { userId: newUser._id, balance: initialBalance },
    });
  } catch (err) {
    console.error("Signup error ❌", err);
    res.status(500).json({ message: "Server error during signup" });
  }
});

/* ----------------- SIGNIN (Email/Password) ----------------- */
router.post("/signin", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password");
    if (!user)
      return res.status(400).json({ message: "Invalid email or password ❌" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid email or password ❌" });

    const token = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || "ShivSecret",
      { expiresIn: "1h" }
    );

    res.status(200).json({
      message: "Login successful ✅",
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("Signin error ❌", err);
    res.status(500).json({ message: "Server error during signin" });
  }
});

/* ----------------- GOOGLE SIGNIN ----------------- */
router.post("/google-signin", async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ message: "No token provided ❌" });

    const ticket = await client.verifyIdToken({ idToken: token, audience: CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload) return res.status(401).json({ message: "Invalid Google token ❌" });

    const { sub: googleId, email, given_name: firstName, family_name: lastName, picture } = payload;

    let user = await User.findOne({ email });
    if (!user) {
      user = new User({
        googleId,
        firstName,
        lastName,
        email,
        picture,
        password: null, // password optional for Google users
      });
      await user.save();

      const newAccount = new Account({ userId: user._id, balance: 100 });
      await newAccount.save();

      console.log("New user registered with Google ✅");
    } else {
      console.log("Existing user logged in with Google ✅");
    }

    const appToken = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || "ShivSecret",
      { expiresIn: "1h" }
    );

    res.status(200).json({
      message: "Google login successful ✅",
      token: appToken,
      user: { id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, picture: user.picture },
    });
  } catch (err) {
    console.error("Google Sign-In error ❌", err);
    res.status(500).json({ message: "Server error during Google sign-in", error: err.message });
  }
});

/* ----------------- UPDATE USER ----------------- */
router.put("/", authMiddleware, async (req, res) => {
  const { success } = updateBody.safeParse(req.body);
  if (!success) return res.status(411).json({ message: "Error while updating information" });

  try {
    const updatedUser = await User.findByIdAndUpdate(req.userId, req.body, { new: true }).select("-password");
    if (!updatedUser) return res.status(404).json({ message: "User not found" });

    res.json({ message: "Updated successfully", user: updatedUser });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
});

/* ----------------- GET USERS ----------------- */
router.get("/user", async (req, res) => {
  try {
    const filter = req.query.filter || "";
    const users = await User.find({
      $or: [
        { firstName: { $regex: filter, $options: "i" } },
        { lastName: { $regex: filter, $options: "i" } },
      ],
    });

    res.json({
      users: users.map(user => ({
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        _id: user._id,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
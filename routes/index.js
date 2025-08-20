const express = require('express');

const userRouter = require("./user");

const router = express.Router();   // <-- capital "R" likhna hai
const accountRouter=require("./account")

router.use("/user", userRouter);
router.use("/account",accountRouter);

module.exports = router;

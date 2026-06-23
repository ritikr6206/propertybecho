require('dotenv').config();
const mongoose = require('mongoose');
const { createTransactionFromOffer } = require('./services/transactionService');
const Offer = require('./models/Offer');
const Property = require('./models/Property');
const Conversation = require('./models/Conversation');
const Transaction = require('./models/Transaction');
const TransactionEvent = require('./models/TransactionEvent');

async function test() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  // Get the offer that is accepted
  const offer = await Offer.findOne({ status: "accepted" }).populate("property");
  if (!offer) {
    console.log("No accepted offer found");
    process.exit(1);
  }

  const property = await Property.findById(offer.property._id);
  
  try {
    console.log("Trying to create transaction...");
    await createTransactionFromOffer(offer, property, offer.seller);
    console.log("Success!");
  } catch (error) {
    console.error("Error creating transaction:", error);
  }
  process.exit(0);
}

test();

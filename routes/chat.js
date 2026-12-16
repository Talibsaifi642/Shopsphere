const express = require('express');
const router = express.Router();

// A simple mock AI chatbot endpoint
router.post('/', (req, res) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message is required.' });
  }

  const msg = message.toLowerCase();
  let reply = "I'm a simulated AI assistant! I'm here to help you with anything related to our store. You can ask me about shipping, products, or returns.";

  if (msg.includes('shipping') || msg.includes('delivery')) {
    reply = "We offer free standard shipping on all orders over $50! Standard shipping typically takes 3-5 business days.";
  } else if (msg.includes('return') || msg.includes('refund')) {
    reply = "You can return any unused items within 30 days of purchase for a full refund. Just contact our support team to get a return label.";
  } else if (msg.includes('product') || msg.includes('stock')) {
    reply = "We carry a curated selection of everyday goods including bags, electronics, and apparel. Check out our catalog on the homepage!";
  } else if (msg.includes('hello') || msg.includes('hi ')) {
    reply = "Hello there! How can I help you today?";
  }

  // Simulate network delay for "AI thinking"
  setTimeout(() => {
    res.json({ response: reply });
  }, 1000);
});

module.exports = router;

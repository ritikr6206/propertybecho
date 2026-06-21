const express = require("express");
const router = express.Router();
const {
  createOffer,
  getMyOffers,
  getPropertyOffers,
  getOfferById,
  acceptOffer,
  rejectOffer,
  counterOffer,
} = require("../controllers/offerController");
const { protect } = require("../middleware/authMiddleware");

// All offer routes are protected
router.use(protect);

router.post("/", createOffer);
router.get("/my-offers", getMyOffers);
router.get("/property-offers", getPropertyOffers);
router.get("/:id", getOfferById);

router.put("/:id/accept", acceptOffer);
router.put("/:id/reject", rejectOffer);
router.put("/:id/counter", counterOffer);

module.exports = router;

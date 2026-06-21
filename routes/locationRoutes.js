const express = require("express");
const router = express.Router();

const {
  getNearbyProperties,
  getPropertiesInBounds,
} = require("../controllers/locationController");

router.get("/nearby", getNearbyProperties);
router.get("/bounds", getPropertiesInBounds);

module.exports = router;

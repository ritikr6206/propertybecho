"""
Random Forest Price Prediction Model
=====================================
Predicts expected property price based on features (area, bedrooms,
bathrooms, propertyType, listingType, city). Flags anomalies when
actual price deviates significantly from the prediction.

Part of the HybridGuard ML microservice.
"""

import os
import numpy as np
import joblib
from pymongo import MongoClient
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score, mean_squared_error

# ─────────────────────────────────────────────────────────────────
# Constants
# ─────────────────────────────────────────────────────────────────

MONGO_URI = (
    "mongodb+srv://ritik:ritik123@propertybecho.lfzmfkn.mongodb.net/"
    "real_estate_db?retryWrites=true&w=majority&appName=propertybecho"
)

# Area unit → square feet conversion factors (same as Node.js backend)
AREA_TO_SQFT = {
    "sqft": 1,
    "sqm": 10.764,
    "sqyd": 9,
    "acre": 43560,
    "hectare": 107639,
    "marla": 272.25,
    "kanal": 5445,
}

# Paths for persisting trained model artifacts
_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(_BASE_DIR, "trained_models", "price_model.pkl")
ENCODERS_PATH = os.path.join(_BASE_DIR, "trained_models", "price_encoders.pkl")


# ─────────────────────────────────────────────────────────────────
# PriceModel Class
# ─────────────────────────────────────────────────────────────────

class PriceModel:
    """Random Forest price prediction with anomaly detection."""

    def __init__(self):
        self.model = None
        self.encoders = {}          # {feature_name: LabelEncoder}
        self.model_trained = False
        self._load_saved_model()

    # ── Persistence ──────────────────────────────────────────────

    def _load_saved_model(self):
        """Load a previously trained model + encoders from disk."""
        try:
            if os.path.exists(MODEL_PATH) and os.path.exists(ENCODERS_PATH):
                self.model = joblib.load(MODEL_PATH)
                self.encoders = joblib.load(ENCODERS_PATH)
                self.model_trained = True
                print("[PriceModel] Loaded saved model from disk")
        except Exception as e:
            print(f"[PriceModel] Could not load saved model: {e}")
            self.model = None
            self.encoders = {}
            self.model_trained = False

    def _save_model(self):
        """Persist the trained model + encoders to disk."""
        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        joblib.dump(self.model, MODEL_PATH)
        joblib.dump(self.encoders, ENCODERS_PATH)
        print(f"[PriceModel] Model saved to {MODEL_PATH}")

    # ── Helpers ──────────────────────────────────────────────────

    @staticmethod
    def _normalize_area(area, unit):
        """Convert area to square feet."""
        multiplier = AREA_TO_SQFT.get(str(unit).lower(), 1)
        return float(area) * multiplier

    def _encode_feature(self, feature_name, value):
        """
        Encode a categorical value using the fitted LabelEncoder.
        If the value was never seen during training, fall back to the
        most frequent class (index 0 after sort).
        """
        encoder = self.encoders.get(feature_name)
        if encoder is None:
            return 0

        value_str = str(value).lower().strip()
        if value_str in encoder.classes_:
            return int(encoder.transform([value_str])[0])
        else:
            print(f"[PriceModel] Unseen {feature_name} value '{value}', "
                  f"falling back to '{encoder.classes_[0]}'")
            return 0

    # ── Training ─────────────────────────────────────────────────

    def train(self):
        """
        Train the Random Forest on property data from MongoDB.

        Returns
        -------
        dict  with keys: status, samples_used, metrics, feature_importance
        """
        print("[PriceModel] Connecting to MongoDB…")
        client = None
        try:
            client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=10000)
            db = client["real_estate_db"]
            collection = db["properties"]

            # Query active properties with valid price and area
            # Exclude fraud-labeled properties (manipulated prices corrupt training)
            query = {
                "isDeleted": {"$ne": True},
                "price": {"$gt": 0},
                "area": {"$gt": 0},
                "city": {"$exists": True, "$ne": ""},
                "propertyType": {"$exists": True, "$ne": ""},
                "listingType": {"$exists": True, "$ne": ""},
                "$or": [{"_fraud_label": False}, {"_fraud_label": {"$exists": False}}],
            }
            projection = {
                "price": 1, "area": 1, "areaUnit": 1,
                "bedrooms": 1, "bathrooms": 1,
                "propertyType": 1, "listingType": 1, "city": 1,
            }

            properties = list(collection.find(query, projection))
            print(f"[PriceModel] Fetched {len(properties)} properties from MongoDB")

            if len(properties) < 5:
                return {
                    "status": "error",
                    "message": f"Insufficient data: only {len(properties)} properties found (need >= 5)",
                }

            # ── Feature extraction ───────────────────────────────
            areas = []
            bedrooms = []
            bathrooms = []
            property_types = []
            listing_types = []
            cities = []
            prices = []

            for prop in properties:
                area_sqft = self._normalize_area(
                    prop.get("area", 0),
                    prop.get("areaUnit", "sqft"),
                )
                if area_sqft <= 0:
                    continue

                areas.append(area_sqft)
                bedrooms.append(int(prop.get("bedrooms", 0)))
                bathrooms.append(int(prop.get("bathrooms", 0)))
                property_types.append(str(prop.get("propertyType", "flat")).lower())
                listing_types.append(str(prop.get("listingType", "sale")).lower())
                cities.append(str(prop.get("city", "unknown")).lower().strip())
                prices.append(float(prop["price"]))

            if len(prices) < 5:
                return {
                    "status": "error",
                    "message": f"Insufficient valid data after filtering: {len(prices)} samples",
                }

            # ── Encode categoricals ──────────────────────────────
            self.encoders = {}

            le_property_type = LabelEncoder()
            property_type_encoded = le_property_type.fit_transform(property_types)
            self.encoders["propertyType"] = le_property_type

            le_listing_type = LabelEncoder()
            listing_type_encoded = le_listing_type.fit_transform(listing_types)
            self.encoders["listingType"] = le_listing_type

            le_city = LabelEncoder()
            city_encoded = le_city.fit_transform(cities)
            self.encoders["city"] = le_city

            # ── Build feature matrix ─────────────────────────────
            X = np.column_stack([
                np.array(areas),
                np.array(bedrooms),
                np.array(bathrooms),
                property_type_encoded,
                listing_type_encoded,
                city_encoded,
            ])
            y = np.array(prices)

            # ── Train / test split ───────────────────────────────
            test_size = min(0.2, max(0.1, 2 / len(y)))
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=test_size, random_state=42,
            )

            # ── Fit Random Forest ────────────────────────────────
            self.model = RandomForestRegressor(
                n_estimators=100,
                random_state=42,
                n_jobs=-1,
            )
            self.model.fit(X_train, y_train)
            self.model_trained = True

            # ── Evaluate ─────────────────────────────────────────
            y_pred = self.model.predict(X_test)
            mae = mean_absolute_error(y_test, y_pred)
            r2 = r2_score(y_test, y_pred)
            rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))

            # ── Feature importance ───────────────────────────────
            feature_names = [
                "area_sqft", "bedrooms", "bathrooms",
                "propertyType", "listingType", "city",
            ]
            importance = dict(zip(
                feature_names,
                [round(float(v), 4) for v in self.model.feature_importances_],
            ))

            # ── Save model ───────────────────────────────────────
            self._save_model()

            result = {
                "status": "success",
                "samples_used": len(prices),
                "train_samples": len(X_train),
                "test_samples": len(X_test),
                "metrics": {
                    "mae": round(float(mae), 2),
                    "r2_score": round(float(r2), 4),
                    "rmse": round(rmse, 2),
                },
                "feature_importance": importance,
            }
            print(f"[PriceModel] Training complete — R²={r2:.4f}, MAE={mae:.2f}")
            return result

        except Exception as e:
            print(f"[PriceModel] Training error: {e}")
            raise
        finally:
            if client:
                client.close()

    # ── Prediction ───────────────────────────────────────────────

    def predict(self, data):
        """
        Predict property price and detect anomalies.

        Parameters
        ----------
        data : dict
            Must contain: area, propertyType, listingType, city, price.
            Optional: areaUnit (default "sqft"), bedrooms, bathrooms.

        Returns
        -------
        dict with: predicted_price, actual_price, deviation_percent,
                   is_anomaly, anomaly_type, score_contribution, confidence
        """
        if not self.model_trained:
            raise RuntimeError("Model not trained. Call train() first.")

        # ── Extract and normalise inputs ─────────────────────────
        area_sqft = self._normalize_area(
            data.get("area", 0),
            data.get("areaUnit", "sqft"),
        )
        bedrooms_val = int(data.get("bedrooms", 0))
        bathrooms_val = int(data.get("bathrooms", 0))
        actual_price = float(data["price"])

        property_type_enc = self._encode_feature("propertyType", data.get("propertyType", "flat"))
        listing_type_enc = self._encode_feature("listingType", data.get("listingType", "sale"))
        city_enc = self._encode_feature("city", data.get("city", "unknown"))

        # ── Predict ──────────────────────────────────────────────
        features = np.array([[
            area_sqft,
            bedrooms_val,
            bathrooms_val,
            property_type_enc,
            listing_type_enc,
            city_enc,
        ]])
        predicted_price = float(self.model.predict(features)[0])

        # ── Deviation analysis ───────────────────────────────────
        if predicted_price > 0:
            deviation_percent = round(
                ((actual_price - predicted_price) / predicted_price) * 100, 2
            )
        else:
            deviation_percent = 0.0

        abs_deviation = abs(deviation_percent)

        # Anomaly: deviation > 40%
        is_anomaly = abs_deviation > 40

        # Anomaly type
        if not is_anomaly:
            anomaly_type = None
        elif actual_price < predicted_price:
            anomaly_type = "suspiciously_low"
        else:
            anomaly_type = "suspiciously_high"

        # ── Score contribution (0–20) ────────────────────────────
        if abs_deviation < 20:
            score_contribution = 0
        elif abs_deviation < 40:
            score_contribution = 5
        elif abs_deviation < 60:
            score_contribution = 10
        elif abs_deviation < 80:
            score_contribution = 15
        else:
            score_contribution = 20

        # ── Confidence label ─────────────────────────────────────
        if abs_deviation < 20:
            confidence = "normal"
        elif abs_deviation < 40:
            confidence = "mild_deviation"
        elif abs_deviation < 60:
            confidence = "moderate_deviation"
        elif abs_deviation < 80:
            confidence = "severe_deviation"
        else:
            confidence = "extreme_deviation"

        return {
            "predicted_price": round(predicted_price, 2),
            "actual_price": actual_price,
            "deviation_percent": deviation_percent,
            "is_anomaly": is_anomaly,
            "anomaly_type": anomaly_type,
            "score_contribution": score_contribution,
            "confidence": confidence,
        }

"""
TF-IDF Text Fraud Classifier
==============================
Classifies property descriptions as fraudulent or legitimate using
TF-IDF vectorization + Logistic Regression.

Training data combines synthetic fraud/legit templates with real
property descriptions from MongoDB (assumed legitimate).

Part of the HybridGuard ML microservice.
"""

import os
import numpy as np
import joblib
from pymongo import MongoClient
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

# ─────────────────────────────────────────────────────────────────
# Constants
# ─────────────────────────────────────────────────────────────────

MONGO_URI = (
    "mongodb+srv://ritik:ritik123@propertybecho.lfzmfkn.mongodb.net/"
    "real_estate_db?retryWrites=true&w=majority&appName=propertybecho"
)

_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(_BASE_DIR, "trained_models", "text_model.pkl")
VECTORIZER_PATH = os.path.join(_BASE_DIR, "trained_models", "text_vectorizer.pkl")

# ─────────────────────────────────────────────────────────────────
# Synthetic Training Templates
# ─────────────────────────────────────────────────────────────────

FRAUD_TEMPLATES = [
    # Urgency + direct contact
    "URGENT SALE! Beautiful flat available at throwaway price. Call now on WhatsApp for best deal. Limited time offer, don't miss this opportunity!",
    "Hurry up! Only 2 flats left in this prime location. Contact me directly on telegram for special discount. Act fast before it's gone!",
    "Limited time offer! Luxury apartment at half price. Whatsapp me now at personal number. First come first served basis only.",
    "Don't miss this once in a lifetime deal! Property selling at 50% below market rate. Call now, urgent sale, owner leaving country.",
    "Act fast! Guaranteed returns on this commercial property. Direct deal, no broker. Message me on whatsapp for details immediately.",

    # Too-good-to-be-true + pressure
    "Below market rate! Guaranteed 20% returns annually. This property won't last long. Only serious buyers contact on personal number.",
    "Cheapest deal in entire city! Half price flat with all amenities. Urgent distress sale. Contact owner directly, no agents please.",
    "Unbelievable price! 3 BHK flat at price of 1 BHK. Guaranteed appreciation. Won't find better deal anywhere. Call now!",
    "50% off market value! Owner desperate to sell. Cash buyers preferred. Advance payment gets extra discount. Limited period offer.",
    "Best investment opportunity! Guaranteed rental income. Below market rate. Pay advance to book. Telegram me for secret deal.",

    # Scam indicators
    "Pay advance amount to book this property. Western union or direct transfer accepted. Don't miss this golden opportunity!",
    "Cash only deal. No documentation needed. Quick sale at lowest price ever. WhatsApp for location details. Bring cash, same day transfer.",
    "Leaving country urgently. Selling furnished flat at distress price. First person to pay advance gets the deal. Call now!",
    "Too good to be true? It's real! Premium location flat at throwaway price. Send advance payment to reserve. Don't wait!",
    "Secret sale! Developer clearance at half price. Only through personal contact. No website listing. Hurry, act now or regret later!",

    # Mixed fraud patterns
    "URGENT!!! BEST DEAL GUARANTEED!!! 4 BHK flat only 5 lakh. Call me on personal whatsapp. Limited period. Cash preferred.",
    "Attention investors! Guaranteed 30% returns. Commercial property below market. DM me on telegram for exclusive details. Hurry!!!",
    "Fire sale! Owner in financial trouble. Premium flat at 40% discount. No broker. Direct whatsapp only. Advance required to hold.",
    "LAST CHANCE! Only 1 unit remaining. Cheapest flat in Noida. Guaranteed possession. Message me directly. Don't miss, act fast now!",
    "Distress sale by NRI owner. Below market rate house. Guaranteed clear title. WhatsApp me for deal. Cash payment gets best price.",
]

LEGIT_TEMPLATES = [
    # Standard apartment listings
    "Spacious 3 BHK flat in Indirapuram with 24/7 water supply, power backup, and covered parking. Located near metro station and reputed schools. Semi-furnished with modular kitchen.",
    "Well-maintained 2 BHK apartment in Crossing Republik. Gated society with gym, swimming pool, and children's play area. 5 minutes from NH-24. Ready to move in.",
    "Beautiful 3 BHK flat on 8th floor with balcony overlooking garden. Located in ABC Residency, Vaishali. Marble flooring, wooden wardrobes, and split AC in all rooms.",
    "Premium 4 BHK apartment in Gaur City, Greater Noida West. Club house, jogging track, and 24x7 security. Fully furnished with Italian marble and designer interiors.",
    "Affordable 1 BHK flat in Raj Nagar Extension. Perfect for small families or bachelors. Near market, hospital, and bus stop. Parking available. Fresh paint done.",

    # House listings
    "Independent 3 BHK house with garage in Vasundhara, Ghaziabad. Two floors with terrace. East facing with vastu compliant design. Well connected to main road.",
    "Newly constructed duplex villa in Noida Extension. 4 bedrooms with attached bathrooms, modular kitchen, and servant quarter. Landscaped garden. Ready for possession.",
    "Corner plot independent house in Shalimar Garden. Ground plus two floors. Separate entrance for each floor. Ideal for joint family. Near Anand Vihar metro.",
    "Elegant kothi in Sector 50, Noida. 5 BHK with home theater room and study. Premium fittings throughout. Surrounded by parks and green areas.",
    "Renovated 2 BHK independent house in Loni. Spacious rooms with natural ventilation. RO water purifier installed. Covered parking for two cars.",

    # Commercial listings
    "Commercial office space of 1200 sqft in Sector 62, Noida. Furnished with 15 workstations, conference room, and pantry. Excellent IT hub location with metro connectivity.",
    "Prime retail shop on ground floor in busy market area of Kaushambi. High footfall location. Suitable for showroom, restaurant, or retail store.",
    "Warehouse space of 5000 sqft available in Hapur Road industrial area. Loading dock, 3-phase electricity, and 24/7 security. Long lease preferred.",

    # Land listings
    "Residential plot of 200 sqyd in approved colony near Hindon Air Force Station. Clear title with all NOCs. Good for building independent house.",
    "Agricultural land of 2 acres in outskirts of Greater Noida. Near upcoming expressway. Suitable for farmhouse or long-term investment.",

    # Rental listings
    "Fully furnished 2 BHK flat available for rent in Ahinsa Khand, Indirapuram. Includes washing machine, fridge, and microwave. Family preferred. No pets.",
    "Semi-furnished 3 BHK apartment for rent in Supertech Capetown, Noida. Gym, pool, and club access included. Monthly rent includes maintenance charges.",
    "Single room with attached bathroom available for rent in Vaishali. Separate entry, shared kitchen. Suitable for working professionals. WiFi included.",
    "Spacious 3 BHK apartment for rent in Mahagun Moderne, Sector 78 Noida. Fully furnished with AC, geyser, and modular kitchen. Premium society amenities.",
    "Well-maintained 2 BHK flat for rent in Crossing Republik. Close to schools, market, and hospital. Power backup and 24/7 water supply. Family only.",
]


# ─────────────────────────────────────────────────────────────────
# TextClassifier Class
# ─────────────────────────────────────────────────────────────────

class TextClassifier:
    """TF-IDF + Logistic Regression text fraud classifier."""

    def __init__(self):
        self.model = None
        self.vectorizer = None
        self.model_trained = False
        self._load_saved_model()

    # ── Persistence ──────────────────────────────────────────────

    def _load_saved_model(self):
        """Load a previously trained model + vectorizer from disk."""
        try:
            if os.path.exists(MODEL_PATH) and os.path.exists(VECTORIZER_PATH):
                self.model = joblib.load(MODEL_PATH)
                self.vectorizer = joblib.load(VECTORIZER_PATH)
                self.model_trained = True
                print("[TextClassifier] Loaded saved model from disk")
        except Exception as e:
            print(f"[TextClassifier] Could not load saved model: {e}")
            self.model = None
            self.vectorizer = None
            self.model_trained = False

    def _save_model(self):
        """Persist the trained model + vectorizer to disk."""
        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        joblib.dump(self.model, MODEL_PATH)
        joblib.dump(self.vectorizer, VECTORIZER_PATH)
        print(f"[TextClassifier] Model saved to {MODEL_PATH}")

    # ── Template accessors (for extensibility) ───────────────────

    @staticmethod
    def _get_fraud_templates():
        """Return synthetic fraud description templates."""
        return list(FRAUD_TEMPLATES)

    @staticmethod
    def _get_legit_templates():
        """Return synthetic legit description templates."""
        return list(LEGIT_TEMPLATES)

    # ── Training ─────────────────────────────────────────────────

    def train(self):
        """
        Train the text fraud classifier.

        Combines synthetic templates (fraud + legit) with real property
        descriptions from MongoDB (assumed legitimate).

        Returns
        -------
        dict  with keys: status, samples_used, fraud_samples, legit_samples, metrics
        """
        # ── Collect training data ────────────────────────────────
        fraud_texts = self._get_fraud_templates()
        legit_texts = self._get_legit_templates()

        fraud_labels = [1] * len(fraud_texts)
        legit_labels = [0] * len(legit_texts)

        # ── Fetch real descriptions from MongoDB ─────────────────
        # Use _fraud_label field to properly separate fraud vs legit
        real_legit = []
        real_fraud = []
        client = None
        try:
            print("[TextClassifier] Connecting to MongoDB...")
            client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=10000)
            db = client["real_estate_db"]
            collection = db["properties"]

            # Fetch legit descriptions
            legit_docs = list(collection.find(
                {"isDeleted": {"$ne": True}, "description": {"$exists": True, "$ne": ""},
                 "$or": [{"_fraud_label": False}, {"_fraud_label": {"$exists": False}}]},
                {"description": 1}
            ))
            real_legit = [d["description"] for d in legit_docs
                          if d.get("description") and len(d["description"].strip()) > 10]

            # Fetch fraud descriptions (scam_description type has the text-based fraud)
            fraud_docs = list(collection.find(
                {"_fraud_label": True, "_fraud_type": "scam_description",
                 "description": {"$exists": True, "$ne": ""}},
                {"description": 1}
            ))
            real_fraud = [d["description"] for d in fraud_docs
                          if d.get("description") and len(d["description"].strip()) > 10]

            print(f"[TextClassifier] Fetched {len(real_legit)} legit + {len(real_fraud)} fraud descriptions from MongoDB")

        except Exception as e:
            print(f"[TextClassifier] MongoDB fetch failed (training on synthetic data only): {e}")
        finally:
            if client:
                client.close()

        # Add real descriptions with correct labels
        legit_texts.extend(real_legit)
        legit_labels.extend([0] * len(real_legit))
        fraud_texts.extend(real_fraud)
        fraud_labels.extend([1] * len(real_fraud))

        # ── Combine all data ─────────────────────────────────────
        all_texts = fraud_texts + legit_texts
        all_labels = fraud_labels + legit_labels

        total_fraud = len(fraud_texts)
        total_legit = len(legit_texts)
        total_samples = len(all_texts)

        print(f"[TextClassifier] Training data: {total_fraud} fraud + {total_legit} legit = {total_samples} total")

        if total_samples < 10:
            return {
                "status": "error",
                "message": f"Insufficient training data: {total_samples} samples",
            }

        # ── Vectorize ────────────────────────────────────────────
        self.vectorizer = TfidfVectorizer(
            max_features=5000,
            ngram_range=(1, 2),
            stop_words="english",
        )
        X = self.vectorizer.fit_transform(all_texts)
        y = np.array(all_labels)

        # ── Train / test split ───────────────────────────────────
        test_size = min(0.2, max(0.1, 2 / len(y)))
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=42, stratify=y,
        )

        # ── Fit Logistic Regression ──────────────────────────────
        self.model = LogisticRegression(
            random_state=42,
            max_iter=1000,
        )
        self.model.fit(X_train, y_train)
        self.model_trained = True

        # ── Evaluate ─────────────────────────────────────────────
        y_pred = self.model.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        precision = precision_score(y_test, y_pred, zero_division=0)
        recall = recall_score(y_test, y_pred, zero_division=0)
        f1 = f1_score(y_test, y_pred, zero_division=0)

        # ── Save model ───────────────────────────────────────────
        self._save_model()

        result = {
            "status": "success",
            "samples_used": total_samples,
            "fraud_samples": total_fraud,
            "legit_samples": total_legit,
            "train_samples": int(X_train.shape[0]),
            "test_samples": int(X_test.shape[0]),
            "metrics": {
                "accuracy": round(float(accuracy), 4),
                "precision": round(float(precision), 4),
                "recall": round(float(recall), 4),
                "f1_score": round(float(f1), 4),
            },
        }
        print(f"[TextClassifier] Training complete — Accuracy={accuracy:.4f}, F1={f1:.4f}")
        return result

    # ── Analysis ─────────────────────────────────────────────────

    def analyze(self, text):
        """
        Classify a property description as fraudulent or legitimate.

        Parameters
        ----------
        text : str
            The property description to analyze.

        Returns
        -------
        dict with: fraud_probability, is_suspicious, score_contribution, confidence
        """
        if not self.model_trained:
            raise RuntimeError("Model not trained. Call train() first.")

        # ── Vectorize and predict ────────────────────────────────
        X = self.vectorizer.transform([text])
        probabilities = self.model.predict_proba(X)[0]

        # Class 1 = fraud
        fraud_prob = float(probabilities[1]) if len(probabilities) > 1 else 0.0

        # ── Suspicious threshold ─────────────────────────────────
        is_suspicious = fraud_prob >= 0.5

        # ── Score contribution (0–18) ────────────────────────────
        if fraud_prob < 0.3:
            score_contribution = 0
        elif fraud_prob < 0.5:
            score_contribution = 5
        elif fraud_prob < 0.7:
            score_contribution = 10
        elif fraud_prob < 0.85:
            score_contribution = 14
        else:
            score_contribution = 18

        # ── Confidence label ─────────────────────────────────────
        if fraud_prob < 0.3:
            confidence = "low_risk"
        elif fraud_prob < 0.5:
            confidence = "medium_risk"
        elif fraud_prob < 0.7:
            confidence = "high_risk"
        else:
            confidence = "critical_risk"

        return {
            "fraud_probability": round(fraud_prob, 4),
            "is_suspicious": is_suspicious,
            "score_contribution": score_contribution,
            "confidence": confidence,
        }

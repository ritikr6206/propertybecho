"""
HybridGuard ML Microservice — Flask Server
============================================
Real Estate Fraud Detection Platform — AI/ML Component

Provides 3 ML models via REST API:
  1. CLIP Image Similarity  (semantic image matching)
  2. Random Forest Price     (price anomaly detection)
  3. TF-IDF Text Classifier  (fraudulent description detection)

Runs on port 5001. Designed to be called by the Node.js backend.
"""

import os
import sys
import traceback
from flask import Flask, request, jsonify
from flask_cors import CORS

# ─────────────────────────────────────────────────────────────────
# Flask App Setup
# ─────────────────────────────────────────────────────────────────

app = Flask(__name__)
CORS(app)  # Allow all origins (Node.js backend at localhost:3000)

# ─────────────────────────────────────────────────────────────────
# Lazy-loaded Model Singletons
# ─────────────────────────────────────────────────────────────────
# Models are instantiated on first use to avoid slow startup.
# CLIP alone is ~600MB and takes seconds to load.

_clip_service = None
_price_model = None
_text_classifier = None


def get_clip_service():
    """Lazy-load CLIP service singleton."""
    global _clip_service
    if _clip_service is None:
        from models.clip_service import CLIPService
        _clip_service = CLIPService()
    return _clip_service


def get_price_model():
    """Lazy-load price model singleton."""
    global _price_model
    if _price_model is None:
        from models.price_model import PriceModel
        _price_model = PriceModel()
    return _price_model


def get_text_classifier():
    """Lazy-load text classifier singleton."""
    global _text_classifier
    if _text_classifier is None:
        from models.text_classifier import TextClassifier
        _text_classifier = TextClassifier()
    return _text_classifier


# ─────────────────────────────────────────────────────────────────
# Health Check
# ─────────────────────────────────────────────────────────────────

@app.route('/health', methods=['GET'])
def health_check():
    """
    GET /health
    Returns service status, GPU info, and model readiness.
    """
    try:
        import torch
        gpu_available = torch.cuda.is_available()
        gpu_name = torch.cuda.get_device_name(0) if gpu_available else None
    except Exception:
        gpu_available = False
        gpu_name = None

    # Check model readiness without loading them
    clip_ready = _clip_service is not None and _clip_service.model_loaded
    price_ready = _price_model is not None and _price_model.model_trained
    text_ready = _text_classifier is not None and _text_classifier.model_trained

    return jsonify({
        'status': 'ok',
        'service': 'HybridGuard ML Microservice',
        'version': '1.0.0',
        'gpu_available': gpu_available,
        'gpu_name': gpu_name,
        'models': {
            'clip': clip_ready,
            'price': price_ready,
            'text': text_ready,
        }
    })


# ═════════════════════════════════════════════════════════════════
# CLIP IMAGE SIMILARITY ENDPOINTS
# ═════════════════════════════════════════════════════════════════

@app.route('/api/ml/image-embedding', methods=['POST'])
def image_embedding():
    """
    POST /api/ml/image-embedding
    Body: {"image_url": "https://..."}
    Returns: {"embedding": [512 floats], "dimensions": 512, "algorithm": "clip_vit_b32"}
    """
    try:
        data = request.get_json()
        if not data or 'image_url' not in data:
            return jsonify({'error': 'Missing required field: image_url'}), 400

        image_url = data['image_url']
        if not image_url or not isinstance(image_url, str):
            return jsonify({'error': 'image_url must be a non-empty string'}), 400

        clip = get_clip_service()
        result = clip.get_embedding(image_url)
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Image embedding failed',
            'detail': str(e),
        }), 500


@app.route('/api/ml/image-similarity', methods=['POST'])
def image_similarity():
    """
    POST /api/ml/image-similarity
    Body: {"embedding1": [...], "embedding2": [...]}
    Returns: {"similarity": 0.95, "is_match": true, "threshold": 0.92}
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'Missing request body'}), 400

        embedding1 = data.get('embedding1')
        embedding2 = data.get('embedding2')

        if not embedding1 or not embedding2:
            return jsonify({'error': 'Missing required fields: embedding1, embedding2'}), 400

        if not isinstance(embedding1, list) or not isinstance(embedding2, list):
            return jsonify({'error': 'embedding1 and embedding2 must be arrays of numbers'}), 400

        clip = get_clip_service()
        result = clip.compute_similarity(embedding1, embedding2)
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Similarity computation failed',
            'detail': str(e),
        }), 500


@app.route('/api/ml/batch-embeddings', methods=['POST'])
def batch_embeddings():
    """
    POST /api/ml/batch-embeddings
    Body: {"image_urls": ["url1", "url2", ...]}
    Returns: {"embeddings": [...], "errors": [...], "total": N, "successful": N, "failed": N}
    """
    try:
        data = request.get_json()
        if not data or 'image_urls' not in data:
            return jsonify({'error': 'Missing required field: image_urls'}), 400

        image_urls = data['image_urls']
        if not isinstance(image_urls, list) or len(image_urls) == 0:
            return jsonify({'error': 'image_urls must be a non-empty array'}), 400

        clip = get_clip_service()
        result = clip.batch_embeddings(image_urls)
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Batch embedding failed',
            'detail': str(e),
        }), 500


# ═════════════════════════════════════════════════════════════════
# RANDOM FOREST PRICE PREDICTION ENDPOINTS
# ═════════════════════════════════════════════════════════════════

@app.route('/api/ml/train-price', methods=['POST'])
def train_price():
    """
    POST /api/ml/train-price
    Trains the Random Forest model on MongoDB data.
    Returns: {"status": "success", "samples_used": N, "metrics": {...}}
    """
    try:
        model = get_price_model()
        result = model.train()
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Price model training failed',
            'detail': str(e),
        }), 500


@app.route('/api/ml/price-predict', methods=['POST'])
def price_predict():
    """
    POST /api/ml/price-predict
    Body: {"area": 1200, "areaUnit": "sqft", "bedrooms": 3, "bathrooms": 2,
           "propertyType": "flat", "listingType": "sale", "city": "Ghaziabad", "price": 500000}
    Returns: {"predicted_price": N, "actual_price": N, "deviation_percent": N,
              "is_anomaly": bool, "anomaly_type": str, "score_contribution": N}
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'Missing request body'}), 400

        # Validate required fields
        required_fields = ['area', 'propertyType', 'listingType', 'city', 'price']
        missing = [f for f in required_fields if f not in data]
        if missing:
            return jsonify({
                'error': f'Missing required fields: {", ".join(missing)}'
            }), 400

        model = get_price_model()

        if not model.model_trained:
            return jsonify({
                'error': 'Price model not trained yet. Call POST /api/ml/train-price first.'
            }), 400

        result = model.predict(data)
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Price prediction failed',
            'detail': str(e),
        }), 500


# ═════════════════════════════════════════════════════════════════
# TF-IDF TEXT FRAUD CLASSIFIER ENDPOINTS
# ═════════════════════════════════════════════════════════════════

@app.route('/api/ml/train-text', methods=['POST'])
def train_text():
    """
    POST /api/ml/train-text
    Trains the TF-IDF + LogisticRegression classifier.
    Returns: {"status": "success", "samples_used": N, "metrics": {...}}
    """
    try:
        classifier = get_text_classifier()
        result = classifier.train()
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Text classifier training failed',
            'detail': str(e),
        }), 500


@app.route('/api/ml/text-analyze', methods=['POST'])
def text_analyze():
    """
    POST /api/ml/text-analyze
    Body: {"text": "URGENT SALE! Call now..."}
    Returns: {"fraud_probability": 0.87, "is_suspicious": true, "score_contribution": 15}
    """
    try:
        data = request.get_json()
        if not data or 'text' not in data:
            return jsonify({'error': 'Missing required field: text'}), 400

        text = data['text']
        if not text or not isinstance(text, str):
            return jsonify({'error': 'text must be a non-empty string'}), 400

        classifier = get_text_classifier()

        if not classifier.model_trained:
            return jsonify({
                'error': 'Text classifier not trained yet. Call POST /api/ml/train-text first.'
            }), 400

        result = classifier.analyze(text)
        return jsonify(result)

    except Exception as e:
        traceback.print_exc()
        return jsonify({
            'error': 'Text analysis failed',
            'detail': str(e),
        }), 500


# ─────────────────────────────────────────────────────────────────
# Error Handlers
# ─────────────────────────────────────────────────────────────────

@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Endpoint not found'}), 404


@app.errorhandler(405)
def method_not_allowed(e):
    return jsonify({'error': 'Method not allowed'}), 405


@app.errorhandler(500)
def internal_error(e):
    return jsonify({'error': 'Internal server error'}), 500


# ─────────────────────────────────────────────────────────────────
# Entry Point
# ─────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    print("=" * 60)
    print("  HybridGuard ML Microservice")
    print("  Real Estate Fraud Detection — AI/ML Component")
    print("=" * 60)

    # Check GPU availability
    try:
        import torch
        if torch.cuda.is_available():
            print(f"  GPU: {torch.cuda.get_device_name(0)}")
        else:
            print("  GPU: Not available (using CPU)")
    except ImportError:
        print("  GPU: PyTorch not installed")

    print(f"  Port: 5001")
    print("=" * 60)
    print()

    app.run(host='0.0.0.0', port=5001, debug=False)

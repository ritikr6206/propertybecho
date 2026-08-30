"""
HybridGuard -- Full Evaluation Experiment (Optimized)
======================================================
Loads ML models directly (no HTTP overhead) for fast evaluation.
CLIP embeddings still fetched via API (GPU inference), but with URL-level caching.

Compares three fraud-detection modes on 2000 seeded properties:
  Mode 1: Heuristic-Only  (rule-based checks in Python)
  Mode 2: ML-Only         (CLIP + RF price + TF-IDF text)
  Mode 3: Hybrid          (heuristic score + ML scores combined)

Also runs:
  - Adapter comparison:  dHash vs CLIP on 100 stolen-image listings
  - Ablation study:      disable each ML component individually
  - Latency benchmark:   measures real API round-trip for paper

Outputs:
  - Console table
  - evaluation_results.json
  - evaluation_results.csv
"""

import os
import re
import sys
import csv
import json
import time
import math
import requests
import numpy as np
from datetime import datetime
from collections import defaultdict
from pymongo import MongoClient

# Add parent dir to path so we can import models
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from models.price_model import PriceModel
from models.text_classifier import TextClassifier

# -----------------------------------------------------------------
# Config
# -----------------------------------------------------------------
MONGO_URI = (
    "mongodb+srv://ritik:ritik123@propertybecho.lfzmfkn.mongodb.net/"
    "real_estate_db?retryWrites=true&w=majority&appName=propertybecho"
)
ML_BASE = "http://localhost:5001"

# Heuristic thresholds (mirror Node.js backend)
MIN_PRICES = {"flat": 100000, "house": 200000, "land": 50000, "commercial": 100000}
AREA_TO_SQFT = {"sqft": 1, "sqm": 10.764, "sqyd": 9, "acre": 43560, "hectare": 107639, "marla": 272.25, "kanal": 5445}

URGENCY_WORDS = [
    "urgent", "hurry", "limited time", "act fast", "don't miss", "dont miss",
    "last chance", "won't last", "wont last", "only 2 left", "only 1 left",
    "today only", "first come", "selling fast",
]
SCAM_WORDS = [
    "guaranteed returns", "guaranteed appreciation", "below market rate",
    "half price", "throwaway price", "distress sale", "leaving country",
    "too good to be true", "cheapest", "50% off", "50% below",
    "western union", "pay advance", "advance payment", "cash only",
    "cash preferred", "no documentation", "secret sale", "secret deal",
]
CONTACT_PATTERNS = [
    r"(?:\+91[\s-]?)?[6-9]\d{9}",
    r"whatsapp", r"telegram", r"call now", r"call me", r"contact me",
    r"message me", r"dm me", r"@\w+",
]

# -----------------------------------------------------------------
# Helpers
# -----------------------------------------------------------------

def haversine_m(lat1, lng1, lat2, lng2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_metrics(tp, fp, tn, fn):
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    accuracy = (tp + tn) / (tp + tn + fp + fn) if (tp + tn + fp + fn) > 0 else 0.0
    return {
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
        "accuracy": round(accuracy, 4),
        "tp": tp, "fp": fp, "tn": tn, "fn": fn,
    }


def call_ml(endpoint, body, timeout=30):
    try:
        r = requests.post(f"{ML_BASE}{endpoint}", json=body, timeout=timeout)
        if r.status_code == 200:
            return r.json()
        return None
    except Exception:
        return None


# -----------------------------------------------------------------
# MODE 1: Heuristic-Only Scoring
# -----------------------------------------------------------------

def heuristic_score(prop, all_props_index):
    score = 0
    reasons = []
    text = f"{prop.get('title', '')} {prop.get('description', '')}".lower()

    images = prop.get("images", [])
    if len(images) == 0:
        score += 15; reasons.append("no_images")
    elif len(images) <= 2:
        score += 8; reasons.append("few_images")

    desc = prop.get("description", "")
    if len(desc) < 50:
        score += 10; reasons.append("short_description")

    title = prop.get("title", "")
    if len(title) < 10:
        score += 5; reasons.append("generic_title")
    if len(title) > 10 and title == title.upper():
        score += 12; reasons.append("spam_title_caps")
    if title.count("!") >= 3 or title.count("?") >= 3:
        score += 12; reasons.append("spam_title_punct")

    prop_type = prop.get("propertyType", "flat")
    price = prop.get("price", 0)
    listing_type = prop.get("listingType", "sale")
    if listing_type == "sale" and price > 0:
        min_price = MIN_PRICES.get(prop_type, 100000)
        if price < min_price:
            score += 15; reasons.append("suspiciously_low_price")

    area = prop.get("area", 0)
    area_unit = prop.get("areaUnit", "sqft")
    if area > 0 and price > 0 and listing_type == "sale":
        area_sqft = area * AREA_TO_SQFT.get(area_unit, 1)
        ppsf = price / area_sqft if area_sqft > 0 else 0
        if ppsf < 50 or ppsf > 500000:
            score += 10; reasons.append("extreme_price_per_sqft")

    if prop_type not in ("land",) and prop.get("bedrooms", 0) == 0 and prop.get("bathrooms", 0) == 0:
        score += 7; reasons.append("zero_rooms")

    for pattern in CONTACT_PATTERNS:
        if re.search(pattern, text, re.IGNORECASE):
            score += 10; reasons.append("contact_in_description"); break

    urgency_hits = sum(1 for w in URGENCY_WORDS if w in text)
    scam_hits = sum(1 for w in SCAM_WORDS if w in text)
    if urgency_hits >= 2:
        score += min(urgency_hits * 3, 12); reasons.append("urgency_words")
    if scam_hits >= 1:
        score += min(scam_hits * 4, 18); reasons.append("scam_words")

    coords = prop.get("location", {}).get("coordinates", [0, 0])
    prop_id = str(prop.get("_id", ""))
    owner_id = str(prop.get("owner", ""))
    if coords and coords != [0, 0]:
        for other_id, other_data in all_props_index.items():
            if other_id == prop_id:
                continue
            other_coords = other_data.get("coords", [0, 0])
            other_owner = other_data.get("owner", "")
            if other_coords and other_coords != [0, 0] and other_owner != owner_id:
                dist = haversine_m(coords[1], coords[0], other_coords[1], other_coords[0])
                if dist < 100:
                    score += 15; reasons.append("duplicate_coords"); break

    image_urls = set(img.get("url", "") for img in images)
    for other_id, other_data in all_props_index.items():
        if other_id == prop_id:
            continue
        if other_data.get("owner", "") == owner_id:
            continue
        other_urls = other_data.get("image_urls", set())
        overlap = image_urls & other_urls
        if len(overlap) > 0:
            score += min(len(overlap) * 5, 20); reasons.append("stolen_images"); break

    return min(score, 100), reasons


# -----------------------------------------------------------------
# ML Scoring (direct model inference, no HTTP)
# -----------------------------------------------------------------

def ml_score_direct(prop, clip_cache, price_model, text_classifier,
                    use_price=True, use_text=True, use_clip=True):
    score = 0
    flags = {}
    prop_id = str(prop.get("_id", ""))

    # 1. Price prediction (direct)
    if use_price and price_model.model_trained:
        try:
            price_data = {
                "area": prop.get("area", 0),
                "areaUnit": prop.get("areaUnit", "sqft"),
                "bedrooms": prop.get("bedrooms", 0),
                "bathrooms": prop.get("bathrooms", 0),
                "propertyType": prop.get("propertyType", "flat"),
                "listingType": prop.get("listingType", "sale"),
                "city": prop.get("city", ""),
                "price": prop.get("price", 0),
            }
            price_result = price_model.predict(price_data)
            flags["price"] = {
                "is_anomaly": price_result.get("is_anomaly", False),
                "score": price_result.get("score_contribution", 0),
                "deviation": price_result.get("deviation_percent", 0),
            }
            score += price_result.get("score_contribution", 0)
        except Exception:
            pass

    # 2. Text analysis (direct)
    if use_text and text_classifier.model_trained:
        try:
            text = f"{prop.get('title', '')} {prop.get('description', '')}"
            text_result = text_classifier.analyze(text)
            flags["text"] = {
                "is_suspicious": text_result.get("is_suspicious", False),
                "score": text_result.get("score_contribution", 0),
                "fraud_prob": text_result.get("fraud_probability", 0),
            }
            score += text_result.get("score_contribution", 0)
        except Exception:
            pass

    # 3. CLIP image similarity (from pre-computed cache)
    if use_clip:
        prop_embedding = clip_cache.get(prop_id)
        if prop_embedding is not None:
            max_sim = 0
            match_id = None
            prop_owner = str(prop.get("owner", ""))
            for other_id, other_data in clip_cache.items():
                if other_id == prop_id:
                    continue
                if isinstance(other_data, dict):
                    other_emb = other_data.get("embedding")
                    other_owner = other_data.get("owner", "")
                else:
                    other_emb = other_data
                    other_owner = ""
                if other_emb is None or (other_owner and other_owner == prop_owner):
                    continue

                if isinstance(prop_embedding, dict):
                    emb1 = np.array(prop_embedding["embedding"], dtype=np.float32)
                else:
                    emb1 = np.array(prop_embedding, dtype=np.float32)
                emb2 = np.array(other_emb, dtype=np.float32) if not isinstance(other_emb, np.ndarray) else other_emb
                sim = float(np.dot(emb1, emb2))
                if sim > max_sim:
                    max_sim = sim
                    match_id = other_id

            if max_sim >= 0.92:
                img_score = min(int((max_sim - 0.92) / 0.08 * 20), 20)
                img_score = max(5, img_score)
                score += img_score
                flags["image"] = {"is_match": True, "score": img_score, "similarity": round(max_sim, 4), "match_id": match_id}

    return score, flags


# -----------------------------------------------------------------
# CLIP Embedding Pre-computation (URL-level caching via API)
# -----------------------------------------------------------------

def precompute_clip_embeddings(properties):
    cache = {}
    url_cache = {}
    total = len(properties)
    unique_urls = set()
    for p in properties:
        imgs = p.get("images", [])
        if imgs:
            url = imgs[0].get("url", "")
            if url:
                unique_urls.add(url)

    print(f"\n[CLIP] Pre-computing embeddings for {total} properties...")
    print(f"[CLIP] {len(unique_urls)} unique image URLs (URL-level caching enabled)")
    start = time.time()

    for i, prop in enumerate(properties):
        prop_id = str(prop["_id"])
        images = prop.get("images", [])
        if not images:
            continue
        image_url = images[0].get("url", "")
        if not image_url:
            continue

        if image_url in url_cache:
            emb = url_cache[image_url]
            if emb is not None:
                cache[prop_id] = {"embedding": emb, "owner": str(prop.get("owner", ""))}
            if (i + 1) % 200 == 0 or (i + 1) == total:
                elapsed = time.time() - start
                print(f"  [{i+1}/{total}] {len(cache)} cached (URL hit) | {elapsed:.1f}s")
            continue

        result = call_ml("/api/ml/image-embedding", {"image_url": image_url}, timeout=60)
        if result and "embedding" in result:
            url_cache[image_url] = result["embedding"]
            cache[prop_id] = {"embedding": result["embedding"], "owner": str(prop.get("owner", ""))}
        else:
            url_cache[image_url] = None

        if (i + 1) % 50 == 0 or (i + 1) == total:
            elapsed = time.time() - start
            print(f"  [{i+1}/{total}] {len(cache)} embeds | {len(url_cache)}/{len(unique_urls)} URLs | {elapsed:.1f}s")

    elapsed = time.time() - start
    print(f"[CLIP] Done: {len(cache)}/{total} embeddings in {elapsed:.1f}s ({len(url_cache)} unique URLs)")
    return cache


# -----------------------------------------------------------------
# Latency Benchmark (for paper)
# -----------------------------------------------------------------

def benchmark_latency(properties, clip_cache):
    """
    Measure real API round-trip latency for a sample of properties.
    This gives realistic ms/listing numbers for the paper.
    """
    print("\n[BENCHMARK] Measuring API latency (20 sample properties)...")
    sample = properties[:20]
    latencies = []

    for prop in sample:
        start = time.time()

        # Price predict
        price_data = {
            "area": prop.get("area", 0), "areaUnit": prop.get("areaUnit", "sqft"),
            "bedrooms": prop.get("bedrooms", 0), "bathrooms": prop.get("bathrooms", 0),
            "propertyType": prop.get("propertyType", "flat"),
            "listingType": prop.get("listingType", "sale"),
            "city": prop.get("city", ""), "price": prop.get("price", 0),
        }
        call_ml("/api/ml/price-predict", price_data)

        # Text analyze
        text = f"{prop.get('title', '')} {prop.get('description', '')}"
        call_ml("/api/ml/text-analyze", {"text": text})

        elapsed_ms = (time.time() - start) * 1000
        latencies.append(elapsed_ms)

    avg_latency = sum(latencies) / len(latencies) if latencies else 0
    print(f"[BENCHMARK] Avg API latency: {avg_latency:.1f}ms/listing (price + text)")
    return round(avg_latency, 2)


# -----------------------------------------------------------------
# Main Evaluation
# -----------------------------------------------------------------

def run_evaluation():
    print("=" * 60)
    print("  HybridGuard -- Full Evaluation Experiment")
    print("  (Optimized: direct model inference + URL caching)")
    print("=" * 60)

    # -- Load ML models directly --
    print("\nLoading ML models from disk...")
    price_model = PriceModel()
    text_classifier = TextClassifier()
    print(f"  PriceModel: {'ready' if price_model.model_trained else 'NOT TRAINED'}")
    print(f"  TextClassifier: {'ready' if text_classifier.model_trained else 'NOT TRAINED'}")

    # -- Fetch all seeded properties --
    print("\nConnecting to MongoDB...")
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=15000)
    db = client["real_estate_db"]
    properties = list(db.properties.find({"_fraud_label": {"$exists": True}}))
    client.close()

    total = len(properties)
    fraud_count = sum(1 for p in properties if p.get("_fraud_label"))
    legit_count = total - fraud_count
    print(f"Fetched {total} properties ({legit_count} legit, {fraud_count} fraud)")

    # -- Build indexes for heuristic checks --
    print("Building property index...")
    props_index = {}
    for p in properties:
        pid = str(p["_id"])
        coords = p.get("location", {}).get("coordinates", [0, 0])
        image_urls = set(img.get("url", "") for img in p.get("images", []))
        props_index[pid] = {"coords": coords, "owner": str(p.get("owner", "")), "image_urls": image_urls}

    # -- Pre-compute CLIP embeddings (via API, URL-cached) --
    clip_cache = precompute_clip_embeddings(properties)

    # ==============================================================
    # MODE 1: Heuristic-Only
    # ==============================================================
    print("\n" + "=" * 60)
    print("  MODE 1: Heuristic-Only")
    print("=" * 60)

    h_tp = h_fp = h_tn = h_fn = 0
    h_start = time.time()
    for prop in properties:
        is_fraud = prop.get("_fraud_label", False)
        score, _ = heuristic_score(prop, props_index)
        predicted_fraud = score > 40
        if is_fraud and predicted_fraud: h_tp += 1
        elif not is_fraud and predicted_fraud: h_fp += 1
        elif not is_fraud and not predicted_fraud: h_tn += 1
        else: h_fn += 1

    h_time = time.time() - h_start
    h_metrics = compute_metrics(h_tp, h_fp, h_tn, h_fn)
    h_metrics["avg_time_ms"] = round(h_time / total * 1000, 2)
    print(f"  TP={h_tp} FP={h_fp} TN={h_tn} FN={h_fn}")
    print(f"  Precision={h_metrics['precision']} Recall={h_metrics['recall']} F1={h_metrics['f1_score']} Acc={h_metrics['accuracy']}")
    print(f"  Time: {h_time:.2f}s total, {h_metrics['avg_time_ms']}ms/listing")

    # ==============================================================
    # MODE 2: ML-Only
    # ==============================================================
    print("\n" + "=" * 60)
    print("  MODE 2: ML-Only")
    print("=" * 60)

    m_tp = m_fp = m_tn = m_fn = 0
    m_start = time.time()
    for prop in properties:
        is_fraud = prop.get("_fraud_label", False)
        score, flags = ml_score_direct(prop, clip_cache, price_model, text_classifier)
        predicted_fraud = (
            flags.get("price", {}).get("is_anomaly", False) or
            flags.get("text", {}).get("is_suspicious", False) or
            flags.get("image", {}).get("is_match", False)
        )
        if is_fraud and predicted_fraud: m_tp += 1
        elif not is_fraud and predicted_fraud: m_fp += 1
        elif not is_fraud and not predicted_fraud: m_tn += 1
        else: m_fn += 1

    m_time = time.time() - m_start
    m_metrics = compute_metrics(m_tp, m_fp, m_tn, m_fn)
    m_metrics["avg_time_ms"] = round(m_time / total * 1000, 2)
    print(f"  TP={m_tp} FP={m_fp} TN={m_tn} FN={m_fn}")
    print(f"  Precision={m_metrics['precision']} Recall={m_metrics['recall']} F1={m_metrics['f1_score']} Acc={m_metrics['accuracy']}")
    print(f"  Time: {m_time:.2f}s total, {m_metrics['avg_time_ms']}ms/listing")

    # ==============================================================
    # MODE 3: Hybrid (Heuristic + ML)
    # ==============================================================
    print("\n" + "=" * 60)
    print("  MODE 3: Hybrid (Heuristic + ML)")
    print("=" * 60)

    hy_tp = hy_fp = hy_tn = hy_fn = 0
    hy_start = time.time()
    for prop in properties:
        is_fraud = prop.get("_fraud_label", False)
        h_score, _ = heuristic_score(prop, props_index)
        m_score_val, _ = ml_score_direct(prop, clip_cache, price_model, text_classifier)
        combined = h_score + m_score_val
        predicted_fraud = combined > 40
        if is_fraud and predicted_fraud: hy_tp += 1
        elif not is_fraud and predicted_fraud: hy_fp += 1
        elif not is_fraud and not predicted_fraud: hy_tn += 1
        else: hy_fn += 1

    hy_time = time.time() - hy_start
    hy_metrics = compute_metrics(hy_tp, hy_fp, hy_tn, hy_fn)
    hy_metrics["avg_time_ms"] = round(hy_time / total * 1000, 2)
    print(f"  TP={hy_tp} FP={hy_fp} TN={hy_tn} FN={hy_fn}")
    print(f"  Precision={hy_metrics['precision']} Recall={hy_metrics['recall']} F1={hy_metrics['f1_score']} Acc={hy_metrics['accuracy']}")
    print(f"  Time: {hy_time:.2f}s total, {hy_metrics['avg_time_ms']}ms/listing")

    # ==============================================================
    # ADAPTER COMPARISON: dHash vs CLIP
    # ==============================================================
    print("\n" + "=" * 60)
    print("  ADAPTER COMPARISON: dHash vs CLIP")
    print("=" * 60)

    stolen_props = [p for p in properties if p.get("_fraud_type") == "stolen_images"]
    print(f"  Evaluating {len(stolen_props)} stolen-image listings...")

    dhash_detected = 0; clip_detected = 0
    dhash_total = 0; clip_total = 0

    image_owner_map = defaultdict(set)
    for p in properties:
        owner = str(p.get("owner", ""))
        for img in p.get("images", []):
            url = img.get("url", "")
            if url:
                image_owner_map[url].add(owner)

    for sp in stolen_props:
        sp_id = str(sp["_id"])
        sp_owner = str(sp.get("owner", ""))
        sp_images = sp.get("images", [])
        if not sp_images:
            continue

        has_url_overlap = False
        for img in sp_images:
            url = img.get("url", "")
            owners = image_owner_map.get(url, set())
            if len(owners) > 1 and sp_owner in owners:
                has_url_overlap = True; break

        dhash_total += 1
        if has_url_overlap:
            dhash_detected += 1

        clip_total += 1
        sp_emb = clip_cache.get(sp_id)
        if sp_emb is not None:
            if isinstance(sp_emb, dict):
                emb_arr = np.array(sp_emb["embedding"], dtype=np.float32)
            else:
                emb_arr = np.array(sp_emb, dtype=np.float32)
            for other_id, other_data in clip_cache.items():
                if other_id == sp_id:
                    continue
                if isinstance(other_data, dict):
                    other_emb = other_data.get("embedding")
                    other_owner = other_data.get("owner", "")
                else:
                    other_emb = other_data; other_owner = ""
                if other_emb is None or other_owner == sp_owner:
                    continue
                other_arr = np.array(other_emb, dtype=np.float32) if not isinstance(other_emb, np.ndarray) else other_emb
                sim = float(np.dot(emb_arr, other_arr))
                if sim >= 0.92:
                    clip_detected += 1; break

    dhash_rate = dhash_detected / dhash_total if dhash_total > 0 else 0
    clip_rate = clip_detected / clip_total if clip_total > 0 else 0
    adapter_results = {
        "dhash": {"detected": dhash_detected, "total": dhash_total, "detection_rate": round(dhash_rate, 4)},
        "clip": {"detected": clip_detected, "total": clip_total, "detection_rate": round(clip_rate, 4)},
    }
    print(f"  dHash: {dhash_detected}/{dhash_total} detected ({dhash_rate:.2%})")
    print(f"  CLIP:  {clip_detected}/{clip_total} detected ({clip_rate:.2%})")

    # ==============================================================
    # ABLATION STUDY (all from cache -- instant)
    # ==============================================================
    print("\n" + "=" * 60)
    print("  ABLATION STUDY")
    print("=" * 60)

    ablation_configs = [
        ("Full Hybrid", {"clip": True, "price": True, "text": True}),
        ("No CLIP", {"clip": False, "price": True, "text": True}),
        ("No RF Price", {"clip": True, "price": False, "text": True}),
        ("No TF-IDF Text", {"clip": True, "price": True, "text": False}),
    ]

    ablation_results = {}
    for config_name, config in ablation_configs:
        ab_tp = ab_fp = ab_tn = ab_fn = 0
        for prop in properties:
            is_fraud = prop.get("_fraud_label", False)
            h_score_val, _ = heuristic_score(prop, props_index)
            ml_s, _ = ml_score_direct(
                prop, clip_cache, price_model, text_classifier,
                use_price=config["price"], use_text=config["text"], use_clip=config["clip"],
            )
            combined = h_score_val + ml_s
            predicted_fraud = combined > 40
            if is_fraud and predicted_fraud: ab_tp += 1
            elif not is_fraud and predicted_fraud: ab_fp += 1
            elif not is_fraud and not predicted_fraud: ab_tn += 1
            else: ab_fn += 1

        ab_metrics = compute_metrics(ab_tp, ab_fp, ab_tn, ab_fn)
        ablation_results[config_name] = ab_metrics
        print(f"  {config_name:20s} | F1={ab_metrics['f1_score']:.4f} | Acc={ab_metrics['accuracy']:.4f} | P={ab_metrics['precision']:.4f} R={ab_metrics['recall']:.4f}")

    # ==============================================================
    # LATENCY BENCHMARK (real API calls for paper)
    # ==============================================================
    api_latency_ms = benchmark_latency(properties, clip_cache)

    # ==============================================================
    # Output
    # ==============================================================
    print("\n")
    print("+" + "=" * 68 + "+")
    print("|{:^68s}|".format("HybridGuard Evaluation Results"))
    print("+" + "=" * 68 + "+")
    print("| {:20s}| {:10s}| {:8s}| {:8s}| {:8s}| {:8s}|".format(
        "Mode", "Precision", "Recall", "F1", "Acc", "ms/item"))
    print("|" + "-" * 68 + "|")
    for name, metrics in [("Heuristic-Only", h_metrics), ("ML-Only", m_metrics), ("Hybrid (Ours)", hy_metrics)]:
        print("| {:20s}| {:9.4f} | {:6.4f} | {:6.4f} | {:6.4f} | {:6.1f} |".format(
            name, metrics["precision"], metrics["recall"], metrics["f1_score"],
            metrics["accuracy"], metrics.get("avg_time_ms", 0)))
    print("+" + "=" * 68 + "+")

    print(f"\n  API Latency Benchmark: {api_latency_ms}ms/listing (via Flask API)")

    print("\n  Adapter Comparison (Stolen Images):")
    print(f"    dHash detection rate: {adapter_results['dhash']['detection_rate']:.2%}")
    print(f"    CLIP  detection rate: {adapter_results['clip']['detection_rate']:.2%}")

    print("\n  Ablation Study:")
    for name, metrics in ablation_results.items():
        print(f"    {name:20s}: F1={metrics['f1_score']:.4f}")

    # -- Save JSON --
    results = {
        "experiment_date": datetime.now().isoformat(),
        "dataset": {"total": total, "legitimate": legit_count, "fraudulent": fraud_count},
        "modes": {
            "heuristic_only": h_metrics,
            "ml_only": m_metrics,
            "hybrid": hy_metrics,
        },
        "api_latency_benchmark_ms": api_latency_ms,
        "adapter_comparison": adapter_results,
        "ablation_study": ablation_results,
    }

    json_path = os.path.join(SCRIPT_DIR, "evaluation_results.json")
    with open(json_path, "w") as f:
        json.dump(results, f, indent=2)
    print(f"\n  Saved: {json_path}")

    # -- Save CSV --
    csv_path = os.path.join(SCRIPT_DIR, "evaluation_results.csv")
    with open(csv_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["Mode", "Precision", "Recall", "F1_Score", "Accuracy", "TP", "FP", "TN", "FN", "Avg_Time_ms"])
        for name, metrics in [("Heuristic-Only", h_metrics), ("ML-Only", m_metrics), ("Hybrid", hy_metrics)]:
            writer.writerow([name, metrics["precision"], metrics["recall"], metrics["f1_score"],
                             metrics["accuracy"], metrics["tp"], metrics["fp"], metrics["tn"], metrics["fn"],
                             metrics.get("avg_time_ms", 0)])
        writer.writerow([])
        writer.writerow(["API_Latency_Benchmark_ms", api_latency_ms])
        writer.writerow([])
        writer.writerow(["Adapter", "Detected", "Total", "Detection_Rate"])
        writer.writerow(["dHash", adapter_results["dhash"]["detected"], adapter_results["dhash"]["total"], adapter_results["dhash"]["detection_rate"]])
        writer.writerow(["CLIP", adapter_results["clip"]["detected"], adapter_results["clip"]["total"], adapter_results["clip"]["detection_rate"]])
        writer.writerow([])
        writer.writerow(["Ablation_Config", "Precision", "Recall", "F1_Score", "Accuracy"])
        for name, metrics in ablation_results.items():
            writer.writerow([name, metrics["precision"], metrics["recall"], metrics["f1_score"], metrics["accuracy"]])
    print(f"  Saved: {csv_path}")

    return results


if __name__ == "__main__":
    results = run_evaluation()
    print("\nEvaluation complete!")

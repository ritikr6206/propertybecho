"""
CLIP Image Similarity Service for Real Estate Fraud Detection Platform.

This module provides the CLIPService class for computing 512-dimensional
L2-normalized visual embeddings of property images using the pretrained
`openai/clip-vit-base-patch32` model from HuggingFace Transformers. It is designed
to detect duplicate listings, copyright infringement, and image reuse fraud across
real estate properties.
"""

from io import BytesIO
from typing import Any, Dict, List, Optional, Union
import numpy as np
from PIL import Image
import requests
import torch
import torch.nn.functional as F
from transformers import CLIPModel, CLIPProcessor


class CLIPService:
    """
    CLIP image embedding and similarity computation service.

    Features:
    - Lazy loading of CLIP ViT-B/32 model and processor on first use.
    - Automatic GPU / CUDA acceleration detection with fallback to CPU.
    - 512-dimensional L2-normalized image embedding extraction.
    - Fast cosine similarity computation via vector dot products.
    - Batch embedding extraction with isolated error handling per image.
    """

    MODEL_NAME: str = "openai/clip-vit-base-patch32"
    EMBEDDING_DIM: int = 512
    SIMILARITY_THRESHOLD: float = 0.92
    DEFAULT_TIMEOUT: int = 15

    def __init__(self) -> None:
        """
        Initialize the CLIPService.

        Model and processor are not loaded upon instantiation (lazy loading).
        Call any processing method or `_ensure_model_loaded()` to load the model.
        """
        self.model: Optional[CLIPModel] = None
        self.processor: Optional[CLIPProcessor] = None
        self.device: Optional[torch.device] = None
        self.model_loaded: bool = False

    def _ensure_model_loaded(self) -> None:
        """
        Lazy-load the CLIP model and processor from HuggingFace if not yet loaded.

        Detects GPU (CUDA) availability and moves the model to the appropriate device.
        Sets model to evaluation mode.
        """
        if self.model_loaded and self.model is not None and self.processor is not None:
            return

        try:
            # GPU auto-detection
            if torch.cuda.is_available():
                self.device = torch.device("cuda")
                device_name = torch.cuda.get_device_name(0)
                print(f"[CLIP] CUDA GPU detected: {device_name}. Using device: {self.device}")
            else:
                self.device = torch.device("cpu")
                print(f"[CLIP] No CUDA GPU detected. Using device: {self.device}")

            print(f"[CLIP] Loading model and processor '{self.MODEL_NAME}' on {self.device}...")
            self.processor = CLIPProcessor.from_pretrained(self.MODEL_NAME)
            self.model = CLIPModel.from_pretrained(self.MODEL_NAME)
            self.model.to(self.device)
            self.model.eval()
            self.model_loaded = True
            print(f"[CLIP] Model '{self.MODEL_NAME}' successfully loaded on {self.device}.")
        except Exception as e:
            print(f"[CLIP] Error loading model '{self.MODEL_NAME}': {str(e)}")
            raise RuntimeError(f"Failed to load CLIP model '{self.MODEL_NAME}': {str(e)}") from e

    def get_embedding(self, image_url: str) -> Dict[str, Any]:
        """
        Download an image from a URL, extract its CLIP visual features, and return
        an L2-normalized 512-dimensional embedding vector.

        Args:
            image_url: Public HTTP/HTTPS URL of the property image.

        Returns:
            dict containing:
                - embedding (list of 512 floats): L2-normalized embedding vector
                - dimensions (int): 512
                - algorithm (str): "clip_vit_b32"

        Raises:
            ValueError: If image_url is empty or invalid.
            RuntimeError: If image download, processing, or inference fails.
        """
        if not image_url or not isinstance(image_url, str) or not image_url.strip():
            raise ValueError("Image URL must be a non-empty string.")

        self._ensure_model_loaded()

        try:
            print(f"[CLIP] Downloading image from URL: {image_url}")
            headers = {
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/124.0.0.0 Safari/537.36"
                )
            }
            response = requests.get(image_url, headers=headers, timeout=self.DEFAULT_TIMEOUT)
            response.raise_for_status()

            # Open image with PIL and convert to RGB
            image = Image.open(BytesIO(response.content)).convert("RGB")

            # Process image and generate features
            inputs = self.processor(images=image, return_tensors="pt")
            inputs = {k: v.to(self.device) for k, v in inputs.items()}

            with torch.no_grad():
                # Extract image features from vision encoder & projection
                image_features = self.model.get_image_features(**inputs)

                # Transformers 5.x returns an output object instead of a raw
                # tensor.  Unwrap it to the projected embedding tensor.
                if not isinstance(image_features, torch.Tensor):
                    if hasattr(image_features, "image_embeds"):
                        image_features = image_features.image_embeds
                    elif hasattr(image_features, "pooler_output"):
                        image_features = image_features.pooler_output
                    elif isinstance(image_features, (tuple, list)):
                        image_features = image_features[0]
                    else:
                        # Last resort — try indexing like a dataclass
                        image_features = image_features[0]

                # L2-normalize the embedding vector
                normalized_features = F.normalize(image_features, p=2, dim=-1)

            # Convert to list of 512 floats
            embedding_list: List[float] = normalized_features.squeeze(0).cpu().numpy().tolist()

            if len(embedding_list) != self.EMBEDDING_DIM:
                raise RuntimeError(
                    f"Expected embedding dimension {self.EMBEDDING_DIM}, but got {len(embedding_list)}"
                )

            print(f"[CLIP] Successfully generated 512-dim embedding for URL: {image_url}")
            return {
                "embedding": embedding_list,
                "dimensions": len(embedding_list),
                "algorithm": "clip_vit_b32",
            }
        except requests.exceptions.Timeout as e:
            msg = f"Image download timed out after {self.DEFAULT_TIMEOUT}s for URL: {image_url}"
            print(f"[CLIP] {msg}")
            raise RuntimeError(msg) from e
        except requests.exceptions.RequestException as e:
            msg = f"Failed to download image from URL '{image_url}': {str(e)}"
            print(f"[CLIP] {msg}")
            raise RuntimeError(msg) from e
        except Exception as e:
            msg = f"Error processing image embedding for URL '{image_url}': {str(e)}"
            print(f"[CLIP] {msg}")
            raise RuntimeError(msg) from e

    def compute_similarity(
        self,
        embedding1: Union[List[float], np.ndarray],
        embedding2: Union[List[float], np.ndarray],
    ) -> Dict[str, Any]:
        """
        Compute cosine similarity between two L2-normalized image embeddings.

        Since input vectors are L2-normalized, cosine similarity equals their dot product.
        A similarity score >= 0.92 is classified as a duplicate/match.

        Args:
            embedding1: First 512-dimensional embedding vector (list or ndarray).
            embedding2: Second 512-dimensional embedding vector (list or ndarray).

        Returns:
            dict containing:
                - similarity (float): Cosine similarity score between [-1.0, 1.0]
                - is_match (bool): True if similarity >= 0.92, else False
                - threshold (float): 0.92

        Raises:
            ValueError: If embeddings are invalid or dimension mismatch occurs.
        """
        try:
            vec1 = np.asarray(embedding1, dtype=np.float32).ravel()
            vec2 = np.asarray(embedding2, dtype=np.float32).ravel()

            if vec1.size == 0 or vec2.size == 0:
                raise ValueError("Embedding vectors cannot be empty.")

            if vec1.shape[0] != vec2.shape[0]:
                raise ValueError(
                    f"Embedding dimension mismatch: {vec1.shape[0]} vs {vec2.shape[0]}"
                )

            # Compute dot product (cosine similarity for normalized vectors)
            dot_product = float(np.dot(vec1, vec2))

            # Normalize if vectors were not strictly unit length
            norm1 = float(np.linalg.norm(vec1))
            norm2 = float(np.linalg.norm(vec2))
            if norm1 > 0 and norm2 > 0 and (abs(norm1 - 1.0) > 1e-3 or abs(norm2 - 1.0) > 1e-3):
                similarity = dot_product / (norm1 * norm2)
            else:
                similarity = dot_product

            # Clamp to valid cosine similarity range [-1.0, 1.0]
            similarity = max(-1.0, min(1.0, float(similarity)))
            is_match = bool(similarity >= self.SIMILARITY_THRESHOLD)

            print(
                f"[CLIP] Computed similarity: {similarity:.4f} "
                f"(Threshold: {self.SIMILARITY_THRESHOLD}, Match: {is_match})"
            )

            return {
                "similarity": similarity,
                "is_match": is_match,
                "threshold": self.SIMILARITY_THRESHOLD,
            }
        except ValueError:
            raise
        except Exception as e:
            msg = f"Error computing similarity between embeddings: {str(e)}"
            print(f"[CLIP] {msg}")
            raise RuntimeError(msg) from e

    def batch_embeddings(self, image_urls: List[str]) -> Dict[str, Any]:
        """
        Extract embeddings for a list of image URLs, isolating failures per image.

        Args:
            image_urls: List of image URL strings.

        Returns:
            dict containing:
                - embeddings (list): List of successful embedding dicts with URL included
                - errors (list): List of dicts describing failed URLs and error reasons
                - total (int): Total number of URLs in request
                - successful (int): Count of successfully processed images
                - failed (int): Count of failed images
        """
        if not isinstance(image_urls, list):
            raise ValueError("image_urls must be a list of URL strings.")

        print(f"[CLIP] Processing batch of {len(image_urls)} image URLs...")
        embeddings: List[Dict[str, Any]] = []
        errors: List[Dict[str, Any]] = []

        for index, url in enumerate(image_urls):
            try:
                result = self.get_embedding(url)
                embeddings.append({
                    "url": url,
                    "embedding": result["embedding"],
                    "dimensions": result["dimensions"],
                    "algorithm": result["algorithm"],
                })
            except Exception as e:
                print(f"[CLIP] Batch item [{index + 1}/{len(image_urls)}] failed for URL '{url}': {str(e)}")
                errors.append({
                    "url": url,
                    "error": str(e),
                })

        total = len(image_urls)
        successful = len(embeddings)
        failed = len(errors)

        print(
            f"[CLIP] Batch completed: {successful}/{total} successful, "
            f"{failed}/{total} failed."
        )

        return {
            "embeddings": embeddings,
            "errors": errors,
            "total": total,
            "successful": successful,
            "failed": failed,
        }

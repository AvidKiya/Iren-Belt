#!/usr/bin/env python3
"""Build a compact, offline snapshot of the public SPS WooCommerce catalog.

Run from the repository root:
    python3 scripts/import_catalog.py --output src/catalog.json --variations

The script intentionally keeps only fields used by the storefront. In particular,
WordPress srcset/sizes metadata is discarded to keep the browser bundle small.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlencode
from urllib.request import Request, urlopen

STORE_API = "https://spsshopp.com/wp-json/wc/store/v1"
WP_API = "https://spsshopp.com/wp-json/wp/v2"
PER_PAGE = 100
USER_AGENT = "SPS-Catalog-Importer/1.0 (+public storefront snapshot)"

PRODUCT_FIELDS = ",".join(
    [
        "id",
        "name",
        "slug",
        "type",
        "has_options",
        "prices",
        "images",
        "categories",
        "attributes",
        "is_in_stock",
        "is_purchasable",
        "stock_status",
        "permalink",
        "description",
        "short_description",
        "date_created",
        "on_sale",
        "variations",
    ]
)
CATEGORY_FIELDS = ",".join(["id", "name", "slug", "count", "parent", "image", "permalink"])
VARIATION_FIELDS = ",".join(
    [
        "id",
        "parent",
        "type",
        "prices",
        "images",
        "is_in_stock",
        "is_purchasable",
        "stock_status",
        "low_stock_remaining",
        "variation",
        "attributes",
    ]
)


def request_json(url: str, attempts: int = 4) -> tuple[Any, dict[str, str]]:
    """Fetch JSON with bounded retries; never send credentials or local data."""
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            request = Request(
                url,
                headers={"Accept": "application/json", "User-Agent": USER_AGENT},
            )
            with urlopen(request, timeout=45) as response:
                payload = response.read()
                headers = {key.lower(): value for key, value in response.headers.items()}
            return json.loads(payload.decode("utf-8")), headers
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as error:
            last_error = error
            if attempt + 1 < attempts:
                time.sleep(min(2**attempt * 2, 12))
    raise RuntimeError(f"Could not fetch {url}: {last_error}") from last_error


def collection(base: str, path: str, fields: str) -> list[dict[str, Any]]:
    """Read every page and verify the count advertised by WordPress."""
    result: list[dict[str, Any]] = []
    page = 1
    advertised_total: int | None = None
    advertised_pages: int | None = None
    while True:
        query = urlencode(
            {"per_page": PER_PAGE, "page": page, "_fields": fields}
        )
        data, headers = request_json(f"{base}{path}?{query}")
        if not isinstance(data, list):
            raise RuntimeError(f"Expected a list from {base}{path}, got {type(data).__name__}")
        result.extend(data)
        try:
            advertised_total = int(headers.get("x-wp-total", ""))
        except ValueError:
            advertised_total = None
        try:
            advertised_pages = int(headers.get("x-wp-totalpages", ""))
        except ValueError:
            advertised_pages = None
        if len(data) < PER_PAGE:
            break
        if advertised_pages is not None and page >= advertised_pages:
            break
        page += 1
        if page > 100:
            raise RuntimeError(f"Too many pages from {base}{path}")
    if advertised_total is not None and advertised_total >= 0 and len(result) != advertised_total:
        raise RuntimeError(
            f"Incomplete collection from {base}{path}: got {len(result)}, expected {advertised_total}"
        )
    print(f"Fetched {len(result)} records from {path}", flush=True)
    return result


def decode(value: Any) -> str:
    if value is None:
        return ""
    return unquote(str(value))


def unique(values: list[Any]) -> list[Any]:
    seen: set[Any] = set()
    result: list[Any] = []
    for value in values:
        if value is None or value == "" or value in seen:
            continue
        seen.add(value)
        result.append(value)
    return result


def image_data(image: dict[str, Any] | None) -> dict[str, str]:
    if not image:
        return {"src": "", "thumbnail": "", "alt": ""}
    return {
        "src": image.get("src") or "",
        "thumbnail": image.get("thumbnail") or image.get("src") or "",
        "alt": image.get("alt") or "",
    }


def price_data(prices: dict[str, Any] | None) -> dict[str, Any]:
    prices = prices or {}
    price_range = prices.get("price_range") or {}
    return {
        "price": int(float(prices.get("price") or 0)),
        "regularPrice": int(float(prices.get("regular_price") or prices.get("price") or 0)),
        "salePrice": int(float(prices.get("sale_price") or 0)),
        "rangeMin": int(float(price_range.get("min_amount") or 0)) or None,
        "rangeMax": int(float(price_range.get("max_amount") or 0)) or None,
        "currency": prices.get("currency_code") or "IRT",
    }


def normalize_attributes(attributes: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    normalized = []
    for attribute in attributes or []:
        terms = []
        for term in attribute.get("terms") or []:
            terms.append(
                {
                    "id": term.get("id"),
                    "name": term.get("name") or "",
                    "slug": decode(term.get("slug")),
                }
            )
        normalized.append(
            {
                "id": attribute.get("id"),
                "name": attribute.get("name") or "",
                "taxonomy": attribute.get("taxonomy") or "",
                "hasVariations": bool(attribute.get("has_variations")),
                "terms": terms,
            }
        )
    return normalized


def normalize_variation_stub(variation: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": variation.get("id"),
        "attributes": [
            {"name": item.get("name") or "", "value": decode(item.get("value"))}
            for item in variation.get("attributes") or []
        ],
        "price": None,
        "regularPrice": None,
        "image": "",
        "gallery": [],
        "inStock": True,
        "lowStock": None,
        "variation": "",
    }


def normalize_product(product: dict[str, Any], index: int) -> dict[str, Any]:
    images = [image_data(image) for image in product.get("images") or []]
    # Some Store API responses repeat the featured image. Keep gallery order but remove duplicates.
    gallery = unique([image["src"] for image in images if image["src"]])
    thumbnail = next((image["thumbnail"] for image in images if image["thumbnail"]), "")
    if not thumbnail and gallery:
        thumbnail = gallery[0]
    categories = [
        {
            "id": category.get("id"),
            "name": category.get("name") or "",
            "slug": decode(category.get("slug")),
            "permalink": category.get("link") or "",
        }
        for category in product.get("categories") or []
    ]
    prices = price_data(product.get("prices"))
    in_stock = product.get("is_in_stock")
    if not isinstance(in_stock, bool):
        in_stock = (product.get("stock_status") or "instock") == "instock"
        if product.get("is_purchasable") is False:
            in_stock = False
    return {
        "id": product.get("id"),
        "slug": decode(product.get("slug")),
        "name": product.get("name") or "",
        "type": product.get("type") or "simple",
        "hasOptions": bool(product.get("has_options")),
        "price": prices["price"],
        "regularPrice": prices["regularPrice"],
        "salePrice": prices["salePrice"],
        "priceRange": [prices["rangeMin"], prices["rangeMax"]],
        "oldPrice": prices["regularPrice"] if prices["regularPrice"] > prices["price"] else None,
        "image": thumbnail,
        "gallery": gallery,
        "fallbackImage": f"/images/product-{(index % 10) + 1}.jpg",
        "categories": categories,
        "category": categories[0]["name"] if categories and categories[0]["name"] else "کمربند",
        "categoryNames": [category["name"] for category in categories if category["name"]],
        "categoryIds": [category["id"] for category in categories if category.get("id")],
        "attributes": normalize_attributes(product.get("attributes")),
        "variations": [normalize_variation_stub(item) for item in product.get("variations") or []],
        "inStock": bool(in_stock),
        "badge": "حراج" if product.get("on_sale") else ("ناموجود" if not in_stock else None),
        "isNew": False,
        "sold": 0,
        "description": product.get("description") or product.get("short_description") or "",
        "permalink": product.get("permalink") or "",
        "dateCreated": product.get("date_created") or None,
        "featuredMedia": None,
    }


def normalize_category(category: dict[str, Any], index: int) -> dict[str, Any]:
    image = image_data(category.get("image"))
    return {
        "id": category.get("id"),
        "slug": decode(category.get("slug")),
        "name": category.get("name") or "",
        "count": int(category.get("count") or 0),
        "parent": int(category.get("parent") or 0),
        "image": image["thumbnail"] or image["src"] or f"/images/category-{(index % 5) + 1}.jpg",
        "fallbackImage": f"/images/category-{(index % 5) + 1}.jpg",
        "permalink": category.get("permalink") or "",
    }


def fetch_wp_product_metadata() -> tuple[dict[int, dict[str, Any]], dict[int, str]]:
    records = collection(
        WP_API,
        "/product",
        "id,date,featured_media,product_cat",
    )
    by_id = {int(record["id"]): record for record in records if record.get("id")}
    media_ids = sorted(
        {
            int(record["featured_media"])
            for record in records
            if record.get("featured_media")
        }
    )
    media_urls: dict[int, str] = {}
    for start in range(0, len(media_ids), PER_PAGE):
        batch = media_ids[start : start + PER_PAGE]
        query = urlencode(
            {"include": ",".join(str(item) for item in batch), "per_page": PER_PAGE, "_fields": "id,source_url"}
        )
        data, _ = request_json(f"{WP_API}/media?{query}")
        if not isinstance(data, list):
            raise RuntimeError("Unexpected WordPress media response")
        for media in data:
            if media.get("id") and media.get("source_url"):
                media_urls[int(media["id"])] = media["source_url"]
    print(f"Fetched metadata for {len(records)} products and {len(media_urls)} featured images", flush=True)
    return by_id, media_urls


def fetch_variation_details(variations: list[dict[str, Any]], workers: int) -> tuple[dict[int, dict[str, Any]], list[str]]:
    """Fetch variation records individually; the collection endpoint only exposes stubs."""
    if not variations:
        return {}, []
    details: dict[int, dict[str, Any]] = {}
    errors: list[str] = []

    def fetch(variation: dict[str, Any]) -> None:
        variation_id = int(variation["id"])
        try:
            data, _ = request_json(
                f"{STORE_API}/products/{variation_id}?{urlencode({'_fields': VARIATION_FIELDS})}",
                attempts=5,
            )
            if not isinstance(data, dict) or data.get("id") != variation_id:
                raise RuntimeError("Invalid variation response")
            details[variation_id] = data
        except Exception as error:  # retain the stub and report it in the snapshot metadata
            errors.append(f"{variation_id}: {error}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as executor:
        futures = [executor.submit(fetch, variation) for variation in variations]
        for completed, _ in enumerate(concurrent.futures.as_completed(futures), start=1):
            if completed % 250 == 0 or completed == len(futures):
                print(f"Variation details: {completed}/{len(futures)}", flush=True)
    return details, errors


def apply_variation_details(product: dict[str, Any], detail: dict[str, Any]) -> None:
    prices = price_data(detail.get("prices"))
    images = [image_data(image) for image in detail.get("images") or []]
    gallery = unique([image["src"] for image in images if image["src"]])
    thumbnail = next((image["thumbnail"] for image in images if image["thumbnail"]), "") or (gallery[0] if gallery else "")
    in_stock = detail.get("is_in_stock")
    if not isinstance(in_stock, bool):
        in_stock = (detail.get("stock_status") or "instock") == "instock"
    product.update(
        {
            "price": prices["price"],
            "regularPrice": prices["regularPrice"],
            "salePrice": prices["salePrice"],
            "oldPrice": prices["regularPrice"] if prices["regularPrice"] > prices["price"] else None,
            "image": thumbnail or product.get("image", ""),
            "gallery": gallery or product.get("gallery", []),
            "inStock": bool(in_stock),
            "lowStock": detail.get("low_stock_remaining"),
            "variation": detail.get("variation") or "",
        }
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="src/catalog.json")
    parser.add_argument("--variations", action="store_true", help="also fetch price/stock/image for every variation")
    parser.add_argument("--workers", type=int, default=8)
    args = parser.parse_args()

    remote_products = collection(STORE_API, "/products", PRODUCT_FIELDS)
    remote_categories = collection(STORE_API, "/products/categories", CATEGORY_FIELDS)
    if not remote_products or not remote_categories:
        raise RuntimeError("The SPS API returned an empty product or category collection")

    products = [normalize_product(product, index) for index, product in enumerate(remote_products)]
    categories = [normalize_category(category, index) for index, category in enumerate(remote_categories)]
    category_by_id = {int(category["id"]): category for category in categories if category.get("id")}
    wp_products, media_urls = fetch_wp_product_metadata()

    # WordPress metadata fills gaps in Store API responses (notably products with no categories).
    for product_index, product in enumerate(products):
        wp = wp_products.get(int(product["id"]), {})
        product["dateCreated"] = product.get("dateCreated") or wp.get("date")
        product["featuredMedia"] = wp.get("featured_media")
        if not product["categoryIds"] and wp.get("product_cat"):
            wp_categories = [
                category_by_id.get(int(category_id))
                for category_id in wp["product_cat"]
                if int(category_id) in category_by_id
            ]
            product["categories"] = [
                {
                    "id": category["id"],
                    "name": category["name"],
                    "slug": category["slug"],
                    "permalink": category["permalink"],
                }
                for category in wp_categories
            ]
            product["categoryNames"] = [category["name"] for category in wp_categories]
            product["categoryIds"] = [category["id"] for category in wp_categories]
        if not product["image"] and product.get("featuredMedia"):
            product["image"] = media_urls.get(int(product["featuredMedia"]), "")
            if product["image"] and not product["gallery"]:
                product["gallery"] = [product["image"]]
        created = product.get("dateCreated")
        try:
            created_timestamp = datetime.fromisoformat(str(created).replace("Z", "+00:00")).timestamp()
            product["isNew"] = time.time() - created_timestamp <= 30 * 24 * 60 * 60
        except (TypeError, ValueError):
            # Store API's default order is newest first; retain a useful fallback for old records.
            product["isNew"] = product_index < 12

    # Add ancestor taxonomy IDs and names so nested category pages match the real WooCommerce tree.
    for product in products:
        direct_ids = list(product["categoryIds"])
        ancestor_ids: list[int] = []
        ancestor_names: list[str] = []
        for category_id in direct_ids:
            seen: set[int] = set()
            current = category_by_id.get(int(category_id))
            while current and current.get("parent") and int(current["parent"]) not in seen:
                parent_id = int(current["parent"])
                seen.add(parent_id)
                ancestor_ids.append(parent_id)
                parent = category_by_id.get(parent_id)
                if parent:
                    ancestor_names.append(parent["name"])
                current = parent
        product["categoryIds"] = unique(direct_ids + ancestor_ids)
        product["categoryNames"] = unique(product["categoryNames"] + ancestor_names)
        if not product.get("category"):
            product["category"] = product["categoryNames"][0] if product["categoryNames"] else "کمربند"
        product["categories"] = product["categoryNames"]

    variation_errors: list[str] = []
    if args.variations:
        stubs = [
            variation
            for product in products
            for variation in product["variations"]
            if variation.get("id")
        ]
        details, variation_errors = fetch_variation_details(stubs, max(1, args.workers))
        by_id = {int(variation["id"]): variation for product in products for variation in product["variations"]}
        for variation_id, detail in details.items():
            if variation_id in by_id:
                apply_variation_details(by_id[variation_id], detail)
        print(f"Variation details fetched: {len(details)}/{len(stubs)}", flush=True)

    snapshot = {
        "meta": {
            "source": "SPS WooCommerce Store API and WordPress REST API",
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "productCount": len(products),
            "categoryCount": len(categories),
            "variationCount": sum(len(product["variations"]) for product in products),
            "variationErrors": variation_errors,
        },
        "categories": categories,
        "products": products,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(output.suffix + ".tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(output)
    print(
        f"Wrote {output}: {len(products)} products, {len(categories)} categories, "
        f"{snapshot['meta']['variationCount']} variations, {len(variation_errors)} variation errors",
        flush=True,
    )
    if variation_errors:
        print("Variation errors were retained in meta.variationErrors; rerun to fill missing details.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

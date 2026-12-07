#!/bin/bash
# Fetch the official U.S. Code (OLRC release point Public Law 119-149, Nov 23, 2026)
# and verify it against us_code/SHA256SUMS.
# Run from us_heart/, or run this script from anywhere; it cds to us_heart/.
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$SCRIPT_DIR/.." && pwd)
cd "$ROOT"

UA='Mozilla/5.0 (compatible; US-Code-fetch/1.0)'
BASE='https://uscode.house.gov/download/releasepoints/us/pl/119/149'
XML_ZIP='_work/us_code/xml_uscAll@119-149.zip'
HTM_ZIP='_work/us_code/htm_uscAll@119-149.zip'
XML_HASH='7ead045c77299322311192edd8c93d282af0ba1634f9721600d81128e6e7d0b0'
HTM_HASH='a9267548abe0f0f5f21b8c5cfc597ba15c1974ac828e3bb580069a157ff9a33f'

mkdir -p _work/us_code us_code/xml us_code/xhtml

echo "Downloading official all-titles XML zip..."
curl -fL -A "$UA" -o "$XML_ZIP" "$BASE/xml_uscAll@119-149.zip"
echo "Downloading official all-titles XHTML zip..."
curl -fL -A "$UA" -o "$HTM_ZIP" "$BASE/htm_uscAll@119-149.zip"

echo "Checking zip hashes..."
echo "$XML_HASH  $XML_ZIP" | sha256sum -c
echo "$HTM_HASH  $HTM_ZIP" | sha256sum -c

echo "Unpacking..."
unzip -o -q "$XML_ZIP" -d us_code/xml
unzip -o -q "$HTM_ZIP" -d us_code/xhtml

echo "Installing official CSS beside the title files..."
unzip -o -q -j us_code/resources/schemaandcss.zip usctitle.css -d us_code/xml
unzip -o -q -j us_code/resources/uscxhtmlcss.zip usc.css -d us_code/xhtml

echo "Checking all recorded hashes in us_code/SHA256SUMS..."
sha256sum -c us_code/SHA256SUMS
echo "OK: files match the 2026-12-03 manifest for release point Public Law 119-149."

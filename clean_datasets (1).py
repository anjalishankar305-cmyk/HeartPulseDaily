"""
Data Cleaning Script for CVD Mini Project
Uses only Python built-ins (csv, math) — no pip install required.
Outputs:
  cardio_train_clean.csv
  CVD_lifestyle_clean.csv
"""
import csv, math, os

BASE = r"c:\Users\insha\Desktop\mini project"

def to_float(val, default=None):
    try: return float(val)
    except: return default

def to_int(val, default=None):
    try: return int(val)
    except: return default

# ─────────────────────────────────────────────────────────────
# DATASET 1: cardio_train.csv  (semicolon-delimited)
# Columns: id;age(days);gender;height;weight;ap_hi;ap_lo;
#          cholesterol;gluc;smoke;alco;active;cardio
# ─────────────────────────────────────────────────────────────
print("=" * 60)
print("Cleaning DATASET 1: cardio_train.csv")
print("=" * 60)

rows1 = []
total_raw = 0
removed_bp = removed_height = removed_weight = removed_dup = 0

with open(os.path.join(BASE, "cardio_train.csv"), newline="", encoding="utf-8") as f:
    reader = csv.DictReader(f, delimiter=";")
    for row in reader:
        total_raw += 1

        age_days = to_float(row["age"])
        height   = to_float(row["height"])
        weight   = to_float(row["weight"])
        ap_hi    = to_int(row["ap_hi"])
        ap_lo    = to_int(row["ap_lo"])

        # Skip rows with missing essentials
        if None in (age_days, height, weight, ap_hi, ap_lo):
            continue

        # Remove impossible blood pressure
        if not (70 <= ap_hi <= 250 and 40 <= ap_lo <= 200 and ap_hi > ap_lo):
            removed_bp += 1
            continue

        # Remove impossible height
        if not (100 <= height <= 220):
            removed_height += 1
            continue

        # Remove impossible weight
        if not (30 <= weight <= 200):
            removed_weight += 1
            continue

        # Derived fields
        age_years = round(age_days / 365.25, 1)
        bmi = round(weight / ((height / 100) ** 2), 2)

        # Map categorical values
        gender_map = {"1": "Female", "2": "Male"}
        chol_map   = {"1": "Normal", "2": "Above Normal", "3": "Well Above Normal"}
        gluc_map   = {"1": "Normal", "2": "Above Normal", "3": "Well Above Normal"}

        clean_row = {
            "age_years":        age_years,
            "gender":           gender_map.get(row["gender"].strip(), row["gender"]),
            "height_cm":        height,
            "weight_kg":        weight,
            "bmi":              bmi,
            "systolic_bp":      ap_hi,
            "diastolic_bp":     ap_lo,
            "cholesterol":      chol_map.get(row["cholesterol"].strip(), row["cholesterol"]),
            "glucose":          gluc_map.get(row["gluc"].strip(), row["gluc"]),
            "smoking":          row["smoke"].strip(),
            "alcohol":          row["alco"].strip(),
            "physically_active":row["active"].strip(),
            "has_cvd":          row["cardio"].strip()
        }
        rows1.append(clean_row)

# Remove duplicates
seen = set()
dedup1 = []
for r in rows1:
    key = tuple(r.values())
    if key not in seen:
        seen.add(key)
        dedup1.append(r)
    else:
        removed_dup += 1

print(f"Total raw rows      : {total_raw}")
print(f"Removed (bad BP)    : {removed_bp}")
print(f"Removed (bad height): {removed_height}")
print(f"Removed (bad weight): {removed_weight}")
print(f"Removed (duplicates): {removed_dup}")
print(f"Final clean rows    : {len(dedup1)}")

# Class balance
cvd_yes = sum(1 for r in dedup1 if r["has_cvd"] == "1")
cvd_no  = len(dedup1) - cvd_yes
print(f"has_cvd=1 (disease) : {cvd_yes}")
print(f"has_cvd=0 (healthy) : {cvd_no}")

out1 = os.path.join(BASE, "cardio_train_clean.csv")
with open(out1, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=dedup1[0].keys())
    writer.writeheader()
    writer.writerows(dedup1)
print(f"Saved -> {out1}\n")


# ─────────────────────────────────────────────────────────────
# DATASET 2: CVD_cleaned.csv  (comma-delimited)
# Columns: General_Health, Checkup, Exercise, Heart_Disease,
#   Skin_Cancer, Other_Cancer, Depression, Diabetes, Arthritis,
#   Sex, Age_Category, Height_(cm), Weight_(kg), BMI,
#   Smoking_History, Alcohol_Consumption, Fruit_Consumption,
#   Green_Vegetables_Consumption, FriedPotato_Consumption
# ─────────────────────────────────────────────────────────────
print("=" * 60)
print("Cleaning DATASET 2: CVD_cleaned.csv")
print("=" * 60)

COL_MAP = {
    "General_Health":               "general_health",
    "Checkup":                      "last_checkup",
    "Exercise":                     "exercise",
    "Heart_Disease":                "has_cvd",
    "Skin_Cancer":                  "skin_cancer",
    "Other_Cancer":                 "other_cancer",
    "Depression":                   "depression",
    "Diabetes":                     "diabetes",
    "Arthritis":                    "arthritis",
    "Sex":                          "sex",
    "Age_Category":                 "age_category",
    "Height_(cm)":                  "height_cm",
    "Weight_(kg)":                  "weight_kg",
    "BMI":                          "bmi",
    "Smoking_History":              "smoking_history",
    "Alcohol_Consumption":          "alcohol_consumption",
    "Fruit_Consumption":            "fruit_consumption",
    "Green_Vegetables_Consumption": "green_veg_consumption",
    "FriedPotato_Consumption":      "fried_potato_consumption"
}

HEALTH_SCORE = {"Poor": 0, "Fair": 1, "Good": 2, "Very Good": 3, "Excellent": 4}
YES_NO_COLS  = {"exercise","has_cvd","skin_cancer","other_cancer",
                "depression","diabetes","arthritis","smoking_history"}

rows2 = []
total_raw2 = 0
removed_missing = removed_bmi = removed_hw = removed_dup2 = 0

with open(os.path.join(BASE, "CVD_cleaned.csv"), newline="", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    for row in reader:
        total_raw2 += 1

        # Rename columns
        clean = {COL_MAP.get(k, k): v.strip() for k, v in row.items()}

        # Drop rows with any empty value
        if any(v == "" for v in clean.values()):
            removed_missing += 1
            continue

        # Validate BMI
        bmi = to_float(clean["bmi"])
        if bmi is None or not (10 <= bmi <= 70):
            removed_bmi += 1
            continue

        # Validate height and weight
        h = to_float(clean["height_cm"])
        w = to_float(clean["weight_kg"])
        if h is None or w is None or not (100 <= h <= 230) or not (20 <= w <= 300):
            removed_hw += 1
            continue

        # Convert Yes/No columns to 1/0
        for col in YES_NO_COLS:
            if clean[col] == "Yes":
                clean[col] = "1"
            elif clean[col] == "No":
                clean[col] = "0"

        # Add ordinal health score
        clean["general_health_score"] = str(HEALTH_SCORE.get(clean["general_health"], ""))

        rows2.append(clean)

# Remove duplicates
seen2 = set()
dedup2 = []
for r in rows2:
    key = tuple(r.values())
    if key not in seen2:
        seen2.add(key)
        dedup2.append(r)
    else:
        removed_dup2 += 1

print(f"Total raw rows        : {total_raw2}")
print(f"Removed (missing vals): {removed_missing}")
print(f"Removed (invalid BMI) : {removed_bmi}")
print(f"Removed (bad H/W)     : {removed_hw}")
print(f"Removed (duplicates)  : {removed_dup2}")
print(f"Final clean rows      : {len(dedup2)}")

cvd2_yes = sum(1 for r in dedup2 if r["has_cvd"] == "1")
cvd2_no  = len(dedup2) - cvd2_yes
print(f"has_cvd=1 (disease)   : {cvd2_yes}")
print(f"has_cvd=0 (healthy)   : {cvd2_no}")

out2 = os.path.join(BASE, "CVD_lifestyle_clean.csv")
with open(out2, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=dedup2[0].keys())
    writer.writeheader()
    writer.writerows(dedup2)
print(f"Saved -> {out2}")

print("\n✅ Both datasets cleaned and saved successfully.")

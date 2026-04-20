from __future__ import annotations

from pathlib import Path
from textwrap import dedent

import nbformat as nbf


ROOT = Path(__file__).resolve().parents[1]
NOTEBOOK_PATH = ROOT / "deliverables" / "Airbnb_Pricing_Analysis_Final_Notebook.ipynb"


def code_cell(source: str) -> nbf.NotebookNode:
    return nbf.v4.new_code_cell(source=dedent(source).strip())


def markdown_cell(source: str) -> nbf.NotebookNode:
    return nbf.v4.new_markdown_cell(source=dedent(source).strip())


def build_notebook() -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook()
    nb["metadata"] = {
        "kernelspec": {
            "display_name": "Python 3",
            "language": "python",
            "name": "python3",
        },
        "language_info": {
            "name": "python",
            "version": "3.12",
        },
        "colab": {"name": NOTEBOOK_PATH.name},
    }

    cells = [
        markdown_cell(
            """
            # Airbnb Pricing Analysis

            **Course:** COMM 4522  
            **Project focus:** Predict nightly Airbnb listing prices in New York City and translate the findings into host-facing pricing recommendations.

            This notebook reproduces the final project analysis used in the presentation deliverable. It clarifies the dataset modality, profiles the data, runs exploratory analysis, compares regression models, and identifies the strongest price drivers.
            """
        ),
        markdown_cell(
            """
            ## 1. Setup

            The notebook expects `data/AB_NYC_2019.csv` in the project folder. If the CSV is missing, it downloads a public mirror so the notebook can still run in Jupyter or Google Colab.
            """
        ),
        code_cell(
            """
            from pathlib import Path
            import json
            import warnings

            import matplotlib.pyplot as plt
            import numpy as np
            import pandas as pd
            import seaborn as sns
            from sklearn.compose import ColumnTransformer
            from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
            from sklearn.impute import SimpleImputer
            from sklearn.inspection import permutation_importance
            from sklearn.linear_model import Ridge
            from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
            from sklearn.model_selection import train_test_split
            from sklearn.pipeline import Pipeline
            from sklearn.preprocessing import OneHotEncoder, StandardScaler

            warnings.filterwarnings("ignore")
            sns.set_theme(style="whitegrid", font="DejaVu Sans")
            plt.rcParams["figure.figsize"] = (10, 6)
            plt.rcParams["figure.dpi"] = 140

            ROOT = Path.cwd()
            if not (ROOT / "data" / "AB_NYC_2019.csv").exists() and (ROOT.parent / "data" / "AB_NYC_2019.csv").exists():
                ROOT = ROOT.parent

            DATA_PATH = ROOT / "data" / "AB_NYC_2019.csv"

            if not DATA_PATH.exists():
                import urllib.request
                DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
                url = "https://huggingface.co/datasets/gradio/NYC-Airbnb-Open-Data/resolve/main/AB_NYC_2019.csv"
                urllib.request.urlretrieve(url, DATA_PATH)

            DATA_PATH
            """
        ),
        markdown_cell("## 2. Load and inspect the raw data"),
        code_cell(
            """
            df = pd.read_csv(DATA_PATH)
            print(df.shape)
            df.head()
            """
        ),
        code_cell(
            """
            raw_overview = pd.DataFrame({
                "dtype": df.dtypes.astype(str),
                "missing_count": df.isna().sum(),
                "missing_pct": (df.isna().sum() / len(df) * 100).round(2),
            }).sort_values(["missing_count", "missing_pct"], ascending=False)

            raw_overview
            """
        ),
        markdown_cell(
            """
            ## 3. Clarify the data modality and build the data profile

            The final project uses **structured tabular listing metadata only**. It does **not** use listing photos, review text, or free-text listing descriptions in the model.
            """
        ),
        code_cell(
            """
            PRICE_CAP = 1000
            MIN_NIGHTS_CAP = 30

            clean = df.loc[
                (df["price"] > 0)
                & (df["price"] <= PRICE_CAP)
                & (df["minimum_nights"] <= MIN_NIGHTS_CAP)
            ].copy()
            clean["reviews_per_month"] = clean["reviews_per_month"].fillna(0)

            profile = {
                "raw_rows": int(len(df)),
                "raw_columns": int(df.shape[1]),
                "clean_rows": int(len(clean)),
                "rows_removed": int(len(df) - len(clean)),
                "removed_pct": round((len(df) - len(clean)) / len(df) * 100, 2),
                "missing_reviews_per_month_pct": round(df["reviews_per_month"].isna().mean() * 100, 2),
                "target_variable": "price",
                "data_modality": "structured tabular listing data only",
            }

            profile
            """
        ),
        code_cell(
            """
            summary_stats = clean[
                [
                    "price",
                    "minimum_nights",
                    "number_of_reviews",
                    "reviews_per_month",
                    "calculated_host_listings_count",
                    "availability_365",
                ]
            ].describe().round(2).T

            summary_stats
            """
        ),
        markdown_cell("## 4. Exploratory analysis"),
        code_cell(
            """
            borough_summary = (
                clean.groupby("neighbourhood_group")
                .agg(
                    listings=("id", "count"),
                    median_price=("price", "median"),
                    mean_price=("price", "mean"),
                )
                .round(2)
                .sort_values("median_price", ascending=False)
            )

            room_type_summary = (
                clean.groupby("room_type")
                .agg(
                    listings=("id", "count"),
                    median_price=("price", "median"),
                    mean_price=("price", "mean"),
                )
                .round(2)
                .sort_values("median_price", ascending=False)
            )

            display(borough_summary)
            display(room_type_summary)
            """
        ),
        code_cell(
            """
            fig, axes = plt.subplots(1, 2, figsize=(14, 5))

            sns.barplot(
                data=borough_summary.reset_index(),
                x="neighbourhood_group",
                y="median_price",
                hue="neighbourhood_group",
                legend=False,
                palette="Blues_d",
                ax=axes[0],
            )
            axes[0].set_title("Median price by borough", fontsize=14, weight="bold")
            axes[0].set_xlabel("")
            axes[0].set_ylabel("Median price (USD)")

            sns.barplot(
                data=room_type_summary.reset_index(),
                x="room_type",
                y="median_price",
                hue="room_type",
                legend=False,
                palette=["#1f3c88", "#f26b3a", "#6c757d"],
                ax=axes[1],
            )
            axes[1].set_title("Median price by room type", fontsize=14, weight="bold")
            axes[1].set_xlabel("")
            axes[1].set_ylabel("Median price (USD)")

            plt.tight_layout()
            plt.show()
            """
        ),
        code_cell(
            """
            sample = clean.sample(min(8000, len(clean)), random_state=42)

            plt.figure(figsize=(8, 8))
            scatter = plt.scatter(
                sample["longitude"],
                sample["latitude"],
                c=np.log1p(sample["price"]),
                cmap="viridis",
                s=10,
                alpha=0.55,
            )
            plt.colorbar(scatter, label="log1p(price)")
            plt.title("Spatial price pattern across NYC listings", fontsize=14, weight="bold")
            plt.xlabel("Longitude")
            plt.ylabel("Latitude")
            plt.show()
            """
        ),
        markdown_cell("## 5. Modeling approach"),
        code_cell(
            """
            features = [
                "neighbourhood_group",
                "room_type",
                "minimum_nights",
                "number_of_reviews",
                "reviews_per_month",
                "calculated_host_listings_count",
                "availability_365",
                "latitude",
                "longitude",
            ]
            categorical = ["neighbourhood_group", "room_type"]
            numeric = [feature for feature in features if feature not in categorical]

            X = clean[features]
            y = np.log1p(clean["price"])

            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, random_state=42
            )

            preprocessor = ColumnTransformer(
                transformers=[
                    (
                        "cat",
                        Pipeline(
                            [
                                ("imputer", SimpleImputer(strategy="most_frequent")),
                                ("encoder", OneHotEncoder(handle_unknown="ignore")),
                            ]
                        ),
                        categorical,
                    ),
                    (
                        "num",
                        Pipeline(
                            [
                                ("imputer", SimpleImputer(strategy="median")),
                                ("scaler", StandardScaler()),
                            ]
                        ),
                        numeric,
                    ),
                ]
            )

            preprocessor
            """
        ),
        code_cell(
            """
            ridge = Pipeline(
                [
                    ("preprocessor", preprocessor),
                    ("model", Ridge(alpha=1.0)),
                ]
            )

            random_forest = Pipeline(
                [
                    ("preprocessor", preprocessor),
                    (
                        "model",
                        RandomForestRegressor(
                            n_estimators=300,
                            min_samples_leaf=2,
                            n_jobs=-1,
                            random_state=42,
                        ),
                    ),
                ]
            )

            def evaluate_pipeline(name, model, X_train, X_test, y_train, y_test):
                model.fit(X_train, y_train)
                pred_log = model.predict(X_test)
                pred_price = np.expm1(pred_log)
                actual_price = np.expm1(y_test)
                return {
                    "model": name,
                    "mae_usd": mean_absolute_error(actual_price, pred_price),
                    "rmse_usd": np.sqrt(mean_squared_error(actual_price, pred_price)),
                    "r2_log_price": r2_score(y_test, pred_log),
                }

            results = [
                evaluate_pipeline("Ridge Regression", ridge, X_train, X_test, y_train, y_test),
                evaluate_pipeline("Random Forest", random_forest, X_train, X_test, y_train, y_test),
            ]

            X_train_dense = preprocessor.fit_transform(X_train)
            X_test_dense = preprocessor.transform(X_test)
            if hasattr(X_train_dense, "toarray"):
                X_train_dense = X_train_dense.toarray()
                X_test_dense = X_test_dense.toarray()

            hgb = HistGradientBoostingRegressor(
                max_depth=8,
                learning_rate=0.05,
                max_iter=300,
                random_state=42,
            )
            hgb.fit(X_train_dense, y_train)
            pred_log = hgb.predict(X_test_dense)
            pred_price = np.expm1(pred_log)
            actual_price = np.expm1(y_test)
            results.append(
                {
                    "model": "HistGradientBoosting",
                    "mae_usd": mean_absolute_error(actual_price, pred_price),
                    "rmse_usd": np.sqrt(mean_squared_error(actual_price, pred_price)),
                    "r2_log_price": r2_score(y_test, pred_log),
                }
            )

            results_df = pd.DataFrame(results).sort_values(
                ["r2_log_price", "mae_usd"], ascending=[False, True]
            )
            results_df.round(3)
            """
        ),
        code_cell(
            """
            plt.figure(figsize=(8, 5))
            sns.barplot(
                data=results_df,
                x="model",
                y="mae_usd",
                hue="model",
                legend=False,
                palette=["#1f3c88", "#3a86ff", "#6c757d"],
            )
            plt.title("Model comparison by mean absolute error", fontsize=14, weight="bold")
            plt.xlabel("")
            plt.ylabel("MAE (USD)")
            plt.show()
            """
        ),
        markdown_cell("## 6. Feature importance and interpretation"),
        code_cell(
            """
            importance = permutation_importance(
                random_forest,
                X_test,
                y_test,
                n_repeats=6,
                random_state=42,
                n_jobs=-1,
                scoring="r2",
            )

            importance_df = (
                pd.Series(importance.importances_mean, index=features)
                .sort_values(ascending=False)
                .rename("importance")
                .reset_index()
                .rename(columns={"index": "feature"})
            )

            importance_df
            """
        ),
        code_cell(
            """
            plt.figure(figsize=(8, 5))
            sns.barplot(
                data=importance_df,
                x="importance",
                y="feature",
                hue="feature",
                legend=False,
                palette="Blues_r",
            )
            plt.title("Permutation importance", fontsize=14, weight="bold")
            plt.xlabel("Decrease in R² when shuffled")
            plt.ylabel("")
            plt.show()
            """
        ),
        markdown_cell(
            """
            ## 7. Final conclusions

            **Main findings**

            1. Room type is the strongest driver of Airbnb price in this dataset.
            2. Micro-location matters more than a coarse borough label alone.
            3. Tree-based models outperform a linear baseline and provide a useful pricing benchmark.
            4. A host-facing pricing tool should be treated as decision support, not as a replacement for local market judgment.
            """
        ),
        code_cell(
            """
            final_summary = {
                "raw_rows": int(len(df)),
                "clean_rows": int(len(clean)),
                "best_model": results_df.iloc[0].to_dict(),
                "top_features": importance_df.head(5).to_dict(orient="records"),
            }

            print(json.dumps(final_summary, indent=2, default=float))
            """
        ),
    ]

    nb["cells"] = cells
    return nb


def main() -> None:
    NOTEBOOK_PATH.parent.mkdir(parents=True, exist_ok=True)
    nb = build_notebook()
    nbf.write(nb, NOTEBOOK_PATH)
    print(f"Wrote {NOTEBOOK_PATH}")


if __name__ == "__main__":
    main()

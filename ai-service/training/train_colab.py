"""Train the medicine-pack detector in Google Colab and export it to ONNX.

In Colab: Runtime > Change runtime type > T4 GPU, then run:
    !pip install ultralytics
    !python train_colab.py --data /content/dataset/data.yaml

Copy the printed best.onnx into ai-service/models/ on your laptop.
"""

import argparse

from ultralytics import YOLO

parser = argparse.ArgumentParser()
parser.add_argument("--data", required=True, help="path to data.yaml from Roboflow")
parser.add_argument("--epochs", type=int, default=50)
parser.add_argument("--imgsz", type=int, default=640)
args = parser.parse_args()

model = YOLO("yolov8n.pt")  # smallest YOLOv8 model, pre-trained on COCO
model.train(data=args.data, epochs=args.epochs, imgsz=args.imgsz)

# Baseline results on the held-out test split (needed for the mid-term).
metrics = model.val(data=args.data, split="test")
print(f"mAP50: {metrics.box.map50:.3f}  mAP50-95: {metrics.box.map:.3f}")
print(f"Precision: {metrics.box.mp:.3f}  Recall: {metrics.box.mr:.3f}")
p, r = metrics.box.mp, metrics.box.mr
print(f"F1: {2 * p * r / (p + r + 1e-9):.3f}")

onnx_path = model.export(format="onnx", imgsz=args.imgsz)
print("ONNX model saved at:", onnx_path)

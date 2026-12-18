# Training the pack detector

Training needs a GPU and PyTorch, so it runs in **Google Colab** (free). The laptop only runs the exported ONNX model.

## 1. Collect photos

- Start with 5 to 10 common medicines.
- Take about 50 photos per medicine: different shelves, angles, distances and lighting.
- Include shelf photos with several packs, not only single packs.

## 2. Label in Roboflow

1. Create a free project at roboflow.com (type: Object Detection).
2. Upload the photos and draw a box around every pack, with the medicine name as the class.
3. Split: 70% train, 20% valid, 10% test.
4. Export in **YOLOv8** format and download the zip.

## 3. Train in Colab

1. Open colab.research.google.com, then Runtime > Change runtime type > **T4 GPU**.
2. Upload the dataset zip and `train_colab.py`, then run:

```
!unzip -q dataset.zip -d /content/dataset
!pip install ultralytics
!python train_colab.py --data /content/dataset/data.yaml
```

3. Note the printed mAP50, precision, recall and F1: these are the baseline results for the report.
4. Download `runs/detect/train/weights/best.onnx`.

## 4. Use it

Copy `best.onnx` to `ai-service/models/best.onnx` and restart the service. `GET /health` then shows `"model_found": true`.

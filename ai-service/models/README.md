Put the trained YOLOv8 model exported to ONNX here as `best.onnx`, then commit it:

```bash
git add -f models/best.onnx
```

A YOLOv8n model is about 12 MB, small enough for Git and for the deployment.
Other model files (`*.pt`, other `*.onnx`) stay out of Git.

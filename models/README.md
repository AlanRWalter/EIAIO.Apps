# Models

Files the EIAIO apps fetch once, only after asking, and use only when their fingerprint matches.

- `nima_mobilenet_aesthetic.onnx` (12.9 MB): the Looks model PictureLab uses to suggest star ratings.
  NIMA (Talebi and Milanfar, Google 2018) on MobileNet, trained on the AVA photo ratings; weights by idealo internet
  GmbH (https://github.com/idealo/image-quality-assessment), Apache License 2.0, converted to ONNX unchanged.

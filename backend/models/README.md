# dermAI YOLOv8 Model Ağırlıkları

Eğittiğiniz YOLOv8 akne tespit modelinin ağırlık dosyasını bu klasöre **`best.pt`** adıyla yerleştirin:

```
backend/models/best.pt
```

- `best.pt` mevcut olduğunda `dermAI API` otomatik olarak `custom_yolov8` modunda açılır ve eğitilmiş ağırlıklarla çıkarım yapar.
- `best.pt` henüz eklenmemişse sistem çökmez; test ve jüri demosu için otomatik olarak yerel `yolov8n.pt` veya OpenCV LAB-eritema yedek tespit motoru (`cv_demo_fallback`) ile çalışmaya devam eder.


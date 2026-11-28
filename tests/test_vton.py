"""Run with python -m unittest discover -s tests -p test_vton.py."""
import base64
from io import BytesIO
from types import SimpleNamespace
import unittest

import numpy as np
from PIL import Image
import torch

from services.vton.engine import condition_tensor, decode_image, letterbox, sample
from services.vton.network import TryOnFlow
from services.vton.pose import pose_map


class PipelineTests(unittest.TestCase):
    def test_full_parameter_layout_without_allocating_weights(self):
        with torch.device("meta"):
            model = TryOnFlow()
        state = model.state_dict()
        self.assertEqual(len(state),366)
        self.assertEqual(tuple(state['single_blocks.15.linear1.weight'].shape),(8960,1280))
        self.assertEqual(tuple(state['final_layer.linear.weight'].shape),(432,1280))

    def test_reduced_network_runs_all_stages_and_depends_on_garment(self):
        torch.manual_seed(11)
        model = TryOnFlow(size=24,count=2,axes=(4,4,4),depths=(1,1,1),patch=2).eval()
        p = torch.randn(1,4,8,6)
        g = torch.randn_like(p)
        with torch.inference_mode():
            torch.manual_seed(42)
            a = sample(model,p,g,1,steps=2)
            torch.manual_seed(42)
            b = sample(model,p,-g,1,steps=2)
        self.assertEqual(a.shape,(1,3,8,6))
        self.assertTrue(torch.isfinite(a).all())
        self.assertFalse(torch.allclose(a,b))

    def test_image_boundaries_and_geometry(self):
        img = Image.new("RGB",(100,50),"white")
        buffer = BytesIO()
        img.save(buffer,format="PNG")
        payload = base64.b64encode(buffer.getvalue()).decode()
        decoded = decode_image("data:image/png;base64,"+payload)
        self.assertEqual(decoded.size,img.size)
        with self.assertRaises(ValueError): decode_image("data:image/jpeg;base64,"+payload)
        canvas,crop = letterbox(img)
        self.assertEqual(canvas.size,(576,864))
        self.assertEqual(canvas.crop(crop).size,(576,288))
        g,_ = condition_tensor(img,Image.new("L",img.size),"cpu",torch.float32)
        self.assertEqual(tuple(g.shape),(1,4,864,576))
        self.assertTrue((g[:,3]==-1).all())

    def test_pose_rejects_missing_subject(self):
        session = SimpleNamespace(get_inputs=lambda:[SimpleNamespace(name="input",shape=(1,3,384,288))],
            run=lambda *_:[np.zeros((1,133,576)),np.zeros((1,133,768))])
        with self.assertRaisesRegex(ValueError,"khớp"):
            pose_map(Image.new("RGB",(80,100)),session)


if __name__ == "__main__":
    unittest.main()

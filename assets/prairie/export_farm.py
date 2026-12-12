"""Export the farmhouse model after editing farm.blend."""
from pathlib import Path
import bpy
root = Path(__file__).resolve().parent
if Path(bpy.data.filepath).resolve() != root / "farm.blend":
    raise ValueError("Open farm.blend before exporting.")
if "FarmRoof" not in bpy.data.objects:
    raise ValueError("Keep the animated empty named FarmRoof.")
bpy.ops.export_scene.gltf(filepath=str(root.parents[1] / "public" / "prairie" / "farm.glb"), export_format="GLB",export_yup=True,export_lights=False,export_cameras=False)

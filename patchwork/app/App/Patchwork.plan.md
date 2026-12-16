# Patchwork plan

A patchwork design assistant for quilters. Design runs top down: the quilter picks a theme (what the quilt shows)
and a tradition (how it is built), then blocks and a setting, then works through three passes (light and dark,
colouring, fabric placement). The rules that grow the quilt are visible data the quilter weights. The full
requirements are kept with the project; this file lists each need's verdict.

| Step | Need | Verdict | Gap |
|---|---|---|---|
| Stage 1 | Rules weighted by the quilter; grow a quilt in the background, and stop it | Ready (Tilings library) | |
| Stage 1 | Grow the first quilt as the app opens without a wait | Workaround: grown in the foreground | GAP-0129 |
| Stage 1 | Look at the whole: colour, light and dark, squint | Ready (Pictures library) | |
| Stage 1 | A fabric's colour | Workaround: typed as #rrggbb, no swatch | GAP-0126 |
| Core 1 | Quilters' words; fabric (material, feel) apart from its print | Ready | |
| Core 1 | Bed sizes (Australian or US), drop and pillow tuck; quilt size in inches from the patch size | Ready | |
| Core 1 | Only the chosen country's beds in the drop-down | Workaround: two drop-downs, one shown | GAP-0133 |
| Core 1 | Choices kept between visits | Ready (one Settings record) | |
| Core 1 | Themes and traditions as lists the quilter can change | Ready | |
| Core 1 | Use it on a tablet by touch | Gap | GAP-0130 |
| Core 2 | Blocks as data, with five tones from light to dark; a starter list of fourteen | Ready (Tilings blocks) | |
| Core 2 | Which blocks are in use, as ticks in the list | Workaround: the table shows true and false | GAP-0134 |
| Core 2 | Edit a block by tapping its pieces | Workaround: the block is typed as tones (1/5, 1x5x1x5) | GAP-0131, GAP-0125 |
| Core 3 | A setting (straight, sashing, medallion), border, and a tradition's goals for the whole as weights | Ready (Tilings SettleBlocks) | |
| Core 4 | Versions: snapshots, branches, side-by-side comparison | Workaround: Version records hold the layout as text (Tilings BlockLayoutText) | GAP-0132 |
| Core 4 | Options grown beside the quilter's design | Workaround: four options from one coded composite (Tilings VaryBlocks), not a general grower | GAP-0127 |
| Core 5 | Switch between one block and the whole quilt; change one block by hand | Ready (Tilings DrawBlockInPlace, ChangeBlock, BlockAt) | |
| Shapes | Curved pieces (quarter circles, circles) and diamonds in blocks; Storm at Sea grows | Ready (Tilings BlockPiece) | |
| Shapes | On-point setting with setting triangles; Aztec set on point | Ready (Tilings On point setting) | |
| Picture | Read a picture before making it: subject, key marks, grey check, a verdict in plain words; frame it close (or whole) | Ready (Tilings ReadAPicture) | |
| Picture | Bigger squares behind the subject, half-square triangles on slanting edges, cutting list in eighths | Ready (Tilings PictureInPatches) | |
| Picture | Four ways to show a picture (Bold shape, Light-and-dark study, Subject in detail, Cartoon colour), one recommended, pick with This one | Workaround: areas held inside Tilings functions, not as a value | GAP-0136 |
| Picture | Nudges in plain words (Simpler, More detail, Calmer background, Bolder, Fewer/More fabrics); detail judged in quilt squares | Ready (Tilings PictureWays/ShowPictureAs nudges) | |
| Picture | Colours a picture needs (about 16), each matched to a stash fabric that keeps its colour, list of fabrics worth buying; whole picture as it is by default; lone specks tidied after matching | Ready (Tilings FabricsForAPicture) | |
| Picture | Finer squares where the picture is busy: the busiest quarter of squares split into four half-size squares; cutting list in two sizes | Ready (Tilings PictureInPatches finer) | |
| Picture | Hexagon picture setting (English paper piecing), busiest hexagons cut into six triangles; cutting list in hexagons and triangles | Ready (Tilings PictureInHexagons) | |
| Picture | Faces: found on this computer (FacesInPicture, YuNet); face squares kept small, eyes/nose/mouth always finest, eyes drawn a little darker, face width in pieces said | Ready (LocalModels FacesInPicture + Tilings faces value) | |
| Later | Colouring pass, fabric inventory from swatch photos, outputs and templates, AI helpers, taste learning | Not started | GAP-0128 |

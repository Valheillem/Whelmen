using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class SpriteSheetProcessor
{
    public static void Process(
        string inputPath,
        string outputPath,
        int cols = 4,
        int rows = 2,
        int frameSize = 512,
        string alignMode = "center",
        double paddingRatio = 0.08,
        string parchmentPath = "",
        string previewPath = "",
        int cellInset = 1)
    {
        using (Bitmap srcOrig = new Bitmap(inputPath))
        using (Bitmap src = new Bitmap(srcOrig.Width, srcOrig.Height, PixelFormat.Format32bppArgb))
        {
            using (Graphics g = Graphics.FromImage(src))
            {
                g.DrawImage(srcOrig, 0, 0, srcOrig.Width, srcOrig.Height);
            }

            int w = src.Width;
            int h = src.Height;

            BitmapData bd = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int bytes = Math.Abs(bd.Stride) * h;
            byte[] pixels = new byte[bytes];
            Marshal.Copy(bd.Scan0, pixels, 0, bytes);

            // 1. Sample background green from corners and mid-edges
            int[,] samplePts = new int[,] {
                { 4, 4 }, { w - 5, 4 }, { 4, h - 5 }, { w - 5, h - 5 },
                { w / 2, 4 }, { w / 2, h - 5 }, { 4, h / 2 }, { w - 5, h / 2 }
            };
            double sumR = 0, sumG = 0, sumB = 0;
            int validSamples = 0;
            for (int i = 0; i < samplePts.GetLength(0); i++)
            {
                int sx = Math.Max(0, Math.Min(w - 1, samplePts[i, 0]));
                int sy = Math.Max(0, Math.Min(h - 1, samplePts[i, 1]));
                int idx = sy * bd.Stride + sx * 4;
                byte b = pixels[idx];
                byte g = pixels[idx + 1];
                byte r = pixels[idx + 2];
                if (g > r + 40 && g > b + 40)
                {
                    sumR += r; sumG += g; sumB += b;
                    validSamples++;
                }
            }

            double bgR = validSamples > 0 ? sumR / validSamples : 0;
            double bgG = validSamples > 0 ? sumG / validSamples : 255;
            double bgB = validSamples > 0 ? sumB / validSamples : 0;
            double bgExcess = Math.Max(60.0, bgG - Math.Max(bgR, bgB));

            Console.WriteLine(string.Format("Source: {0}x{1} | Chroma BG RGB=({2:F0},{3:F0},{4:F0}) excess={5:F0}", w, h, bgR, bgG, bgB, bgExcess));

            // 2. Chroma-key green removal with smooth edge alpha + green despill
            double lowThresh = 22.0;
            double highThresh = Math.Min(115.0, bgExcess * 0.55);

            for (int y = 0; y < h; y++)
            {
                int rowOff = y * bd.Stride;
                for (int x = 0; x < w; x++)
                {
                    int idx = rowOff + x * 4;
                    byte b = pixels[idx];
                    byte g = pixels[idx + 1];
                    byte r = pixels[idx + 2];
                    byte a = pixels[idx + 3];

                    int maxRB = Math.Max(r, b);
                    int excess = g - maxRB;

                    if (excess >= highThresh && g > 75)
                    {
                        pixels[idx] = 0;
                        pixels[idx + 1] = 0;
                        pixels[idx + 2] = 0;
                        pixels[idx + 3] = 0;
                    }
                    else if (excess > lowThresh && g > 45)
                    {
                        double t = (excess - lowThresh) / (highThresh - lowThresh);
                        double newAlpha = (1.0 - t) * a;
                        byte despilledG = (byte)Math.Min((int)g, maxRB);
                        pixels[idx + 1] = despilledG;
                        pixels[idx + 3] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(newAlpha)));
                    }
                    else if (excess > 8 && g > 35)
                    {
                        pixels[idx + 1] = (byte)Math.Min((int)g, maxRB + 6);
                    }
                }
            }

            Marshal.Copy(pixels, 0, bd.Scan0, bytes);
            src.UnlockBits(bd);

            // 3. Measure bounding boxes of all cells (with smart gutter detection per row)
            double cellWf = (double)w / cols;
            double cellHf = (double)h / rows;
            int totalFrames = cols * rows;
            Rectangle[] cellRects = new Rectangle[totalFrames];
            Rectangle[] contentRects = new Rectangle[totalFrames];

            int maxContentW = 1;
            int maxContentH = 1;

            bd = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            Marshal.Copy(bd.Scan0, pixels, 0, bytes);
            src.UnlockBits(bd);

            // Find cleanest horizontal row dividers within +-10% of nominal row boundaries
            int[] rowCuts = new int[rows + 1];
            rowCuts[0] = 0;
            rowCuts[rows] = h;
            int maxRowShift = (int)Math.Round(cellHf * 0.10);
            for (int r = 1; r < rows; r++)
            {
                int nominal = (int)Math.Round(r * cellHf);
                int bestY = nominal;
                int bestScore = int.MaxValue;
                for (int y = Math.Max(1, nominal - maxRowShift); y <= Math.Min(h - 2, nominal + maxRowShift); y++)
                {
                    int rowOff = y * bd.Stride;
                    int opaqueCount = 0;
                    for (int x = 0; x < w; x++)
                    {
                        if (pixels[rowOff + x * 4 + 3] > 20) opaqueCount++;
                    }
                    int distPenalty = Math.Abs(y - nominal);
                    int score = opaqueCount * 1000 + distPenalty;
                    if (score < bestScore)
                    {
                        bestScore = score;
                        bestY = y;
                    }
                }
                rowCuts[r] = bestY;
            }

            // For each row independently, find cleanest vertical column dividers within +-14% of nominal
            int maxColShift = (int)Math.Round(cellWf * 0.14);
            for (int r = 0; r < rows; r++)
            {
                int cy0 = rowCuts[r];
                int cy1 = rowCuts[r + 1];
                int[] colCuts = new int[cols + 1];
                colCuts[0] = 0;
                colCuts[cols] = w;

                for (int c = 1; c < cols; c++)
                {
                    int nominal = (int)Math.Round(c * cellWf);
                    int bestX = nominal;
                    int bestScore = int.MaxValue;
                    for (int x = Math.Max(1, nominal - maxColShift); x <= Math.Min(w - 2, nominal + maxColShift); x++)
                    {
                        int opaqueCount = 0;
                        for (int y = cy0; y < cy1; y++)
                        {
                            if (pixels[y * bd.Stride + x * 4 + 3] > 20) opaqueCount++;
                        }
                        int distPenalty = Math.Abs(x - nominal);
                        int score = opaqueCount * 1000 + distPenalty;
                        if (score < bestScore)
                        {
                            bestScore = score;
                            bestX = x;
                        }
                    }
                    colCuts[c] = bestX;
                }

                for (int c = 0; c < cols; c++)
                {
                    int f = r * cols + c;
                    int cx0 = colCuts[c];
                    int cx1 = colCuts[c + 1];
                    cellRects[f] = new Rectangle(cx0, cy0, cx1 - cx0, cy1 - cy0);

                    int margin = Math.Max(1, cellInset);
                    int minX = cx1, minY = cy1, maxX = cx0, maxY = cy0;
                    bool found = false;

                    for (int y = cy0 + margin; y < cy1 - margin; y++)
                    {
                        int rowOff = y * bd.Stride;
                        for (int x = cx0 + margin; x < cx1 - margin; x++)
                        {
                            byte alpha = pixels[rowOff + x * 4 + 3];
                            if (alpha > 20)
                            {
                                if (x < minX) minX = x;
                                if (x > maxX) maxX = x;
                                if (y < minY) minY = y;
                                if (y > maxY) maxY = y;
                                found = true;
                            }
                        }
                    }

                    if (found)
                    {
                        contentRects[f] = new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
                        if (contentRects[f].Width > maxContentW) maxContentW = contentRects[f].Width;
                        if (contentRects[f].Height > maxContentH) maxContentH = contentRects[f].Height;
                        Console.WriteLine(string.Format("  Frame {0}: bbox=({1},{2}) {3}x{4} in cell [{5}..{6}] ({7}x{8})",
                            f + 1, minX - cx0, minY - cy0, contentRects[f].Width, contentRects[f].Height, cx0, cx1, cellRects[f].Width, cellRects[f].Height));
                    }
                    else
                    {
                        contentRects[f] = Rectangle.Empty;
                        Console.WriteLine(string.Format("  Frame {0}: EMPTY", f + 1));
                    }
                }
            }

            // 4. Uniform scale across all frames to preserve relative size progression
            double targetMax = frameSize * (1.0 - 2.0 * paddingRatio);
            double uniformScale = (alignMode == "center")
                ? targetMax / Math.Max(maxContentW, maxContentH)
                : (double)frameSize / Math.Max(cellWf, cellHf);

            int outW = cols * frameSize;
            int outH = rows * frameSize;

            using (Bitmap dst = new Bitmap(outW, outH, PixelFormat.Format32bppArgb))
            using (Graphics dg = Graphics.FromImage(dst))
            {
                dg.Clear(Color.Transparent);
                dg.InterpolationMode = InterpolationMode.HighQualityBicubic;
                dg.SmoothingMode = SmoothingMode.HighQuality;
                dg.PixelOffsetMode = PixelOffsetMode.HighQuality;
                dg.CompositingQuality = CompositingQuality.HighQuality;

                for (int f = 0; f < totalFrames; f++)
                {
                    if (contentRects[f].IsEmpty) continue;

                    int col = f % cols;
                    int row = f / cols;
                    float destCellX = col * frameSize;
                    float destCellY = row * frameSize;

                    Rectangle sr = (alignMode == "center") ? contentRects[f] : cellRects[f];
                    float dw = (float)(sr.Width * uniformScale);
                    float dh = (float)(sr.Height * uniformScale);
                    float dx = destCellX + (frameSize - dw) / 2.0f;
                    float dy = destCellY + (frameSize - dh) / 2.0f;

                    dg.SetClip(new RectangleF(destCellX, destCellY, frameSize, frameSize));
                    dg.DrawImage(src, new RectangleF(dx, dy, dw, dh), sr, GraphicsUnit.Pixel);
                    dg.ResetClip();
                }

                string outDir = Path.GetDirectoryName(outputPath);
                if (!string.IsNullOrEmpty(outDir) && !Directory.Exists(outDir))
                {
                    Directory.CreateDirectory(outDir);
                }
                dst.Save(outputPath, ImageFormat.Png);
                Console.WriteLine(string.Format("Saved clean spritesheet: {0} ({1}x{2})", outputPath, outW, outH));

                // 5. Optional parchment composite preview with subtle cell grid
                if (!string.IsNullOrEmpty(previewPath))
                {
                    int pw = outW / 2;
                    int ph = outH / 2;
                    using (Bitmap prev = new Bitmap(pw, ph, PixelFormat.Format32bppArgb))
                    using (Graphics pg = Graphics.FromImage(prev))
                    {
                        pg.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        if (!string.IsNullOrEmpty(parchmentPath) && File.Exists(parchmentPath))
                        {
                            using (Bitmap bg = new Bitmap(parchmentPath))
                            {
                                pg.DrawImage(bg, 0, 0, pw, ph);
                            }
                        }
                        else
                        {
                            pg.Clear(Color.FromArgb(240, 224, 192));
                        }

                        using (Pen gridPen = new Pen(Color.FromArgb(65, 90, 65, 40), 1))
                        {
                            for (int c = 1; c < cols; c++)
                            {
                                int gx = c * (pw / cols);
                                pg.DrawLine(gridPen, gx, 0, gx, ph);
                            }
                            for (int r = 1; r < rows; r++)
                            {
                                int gy = r * (ph / rows);
                                pg.DrawLine(gridPen, 0, gy, pw, gy);
                            }
                        }

                        pg.DrawImage(dst, 0, 0, pw, ph);
                        string pDir = Path.GetDirectoryName(previewPath);
                        if (!string.IsNullOrEmpty(pDir) && !Directory.Exists(pDir))
                        {
                            Directory.CreateDirectory(pDir);
                        }
                        prev.Save(previewPath, ImageFormat.Png);
                        Console.WriteLine(string.Format("Saved parchment preview: {0}", previewPath));
                    }
                }
            }
        }
    }
}

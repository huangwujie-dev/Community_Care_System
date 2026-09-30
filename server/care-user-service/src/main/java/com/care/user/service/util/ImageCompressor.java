package com.care.user.service.util;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;

/**
 * 图片压缩工具（纯 JDK ImageIO 实现，无第三方依赖）
 *
 * <p>背景：PC 端上传的服务照片是手机原图（PNG 可达 5MB），小程序加载极慢。
 * 上传时统一压缩：最长边不超过 {@value #MAX_EDGE}px，白底绘制后以 JPEG
 * （质量 {@value #QUALITY}）重新编码，通常可从数 MB 压到一至三百 KB。</p>
 *
 * <p>兼容性：仅处理 png / jpg；webp（ImageIO 不支持解码）与 gif（动图会丢帧）
 * 返回 null，由调用方落盘原文件。压缩结果比原文件更大时同样返回 null。</p>
 */
public final class ImageCompressor {

    /** 压缩后最长边（px）：小程序卡片/轮播展示足够清晰 */
    private static final int MAX_EDGE = 1600;
    /** JPEG 编码质量（0~1） */
    private static final float QUALITY = 0.8f;

    private ImageCompressor() {
    }

    /**
     * 压缩图片字节。
     *
     * @param src 原始图片字节（png/jpg）
     * @return 压缩后的 JPEG 字节；无法处理或压缩无收益时返回 null（调用方保存原文件）
     */
    public static byte[] compress(byte[] src) {
        if (src == null || src.length < 1024) {
            return null;
        }
        BufferedImage img;
        try {
            img = ImageIO.read(new ByteArrayInputStream(src));
        } catch (IOException e) {
            return null;
        }
        if (img == null) {
            // webp / gif / 损坏文件：ImageIO 读不了
            return null;
        }

        // 等比缩放到最长边 MAX_EDGE
        int w = img.getWidth();
        int h = img.getHeight();
        int maxEdge = Math.max(w, h);
        int targetW = w;
        int targetH = h;
        if (maxEdge > MAX_EDGE) {
            double scale = (double) MAX_EDGE / maxEdge;
            targetW = Math.max(1, (int) Math.round(w * scale));
            targetH = Math.max(1, (int) Math.round(h * scale));
        }

        // 白底绘制：PNG 透明区域转 JPEG 时避免变黑
        BufferedImage out = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        try {
            g.setColor(java.awt.Color.WHITE);
            g.fillRect(0, 0, targetW, targetH);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(img, 0, 0, targetW, targetH, null);
        } finally {
            g.dispose();
        }

        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpg");
            if (!writers.hasNext()) {
                return null;
            }
            ImageWriter writer = writers.next();
            ImageOutputStream ios = ImageIO.createImageOutputStream(bos);
            try {
                writer.setOutput(ios);
                ImageWriteParam param = writer.getDefaultWriteParam();
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(QUALITY);
                writer.write(null, new IIOImage(out, null, null), param);
            } finally {
                writer.dispose();
            }
            byte[] result = bos.toByteArray();
            // 压缩无收益（例如本来就是小 JPEG）→ 保留原文件
            if (result.length >= src.length) {
                return null;
            }
            return result;
        } catch (IOException e) {
            return null;
        }
    }
}

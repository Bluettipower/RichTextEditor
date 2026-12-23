import type {
  DOMConversionMap,
  DOMConversionOutput,
  DOMExportOutput,
  EditorConfig,
  LexicalNode,
  NodeKey,
  SerializedLexicalNode,
  Spread,
} from "lexical";
import { $applyNodeReplacement, DecoratorNode } from "lexical";
import * as React from "react";
import { Suspense } from "react";

// eslint-disable-next-line react-refresh/only-export-components
const ImageComponent = React.lazy(() => import("./ImageComponent"));

export interface ImagePayload {
  src: string;
  key?: NodeKey;
  altText: string;
  maxWidth?: number;
  width?: number | string;
  height?: number | string;
}

function isGoogleDocCheckboxImg(img: HTMLImageElement): boolean {
  return (
    img.parentElement != null &&
    img.parentElement.tagName === "LI" &&
    img.previousSibling === null &&
    img.getAttribute("aria-roledescription") === "checkbox"
  );
}

function isPercentSize(value: string | number | undefined): boolean {
  return typeof value === "string" && value.trim().endsWith("%");
}

function parseImageDimension(
  value: string | null,
  fallbackPx: number
): string | number {
  if (!value || value.trim() === "") {
    return fallbackPx;
  }
  const trimmed = value.trim();
  if (trimmed.endsWith("%")) {
    return trimmed;
  }
  if (trimmed === "auto") {
    return "auto";
  }
  const asNumber = Number(trimmed.replace(/px$/i, ""));
  if (!Number.isNaN(asNumber) && asNumber > 0) {
    return asNumber;
  }
  return trimmed;
}

function parseMaxWidthPx(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed === "none" || trimmed.endsWith("%")) {
    return undefined;
  }
  const asNumber = Number(trimmed.replace(/px$/i, ""));
  if (!Number.isNaN(asNumber) && asNumber > 0) {
    return asNumber;
  }
  return undefined;
}

/** 从 DOM 读取宽高：优先 style（与导出一致），兼容历史 width="100%" 属性 */
function readImageDimensionsFromDom(img: HTMLImageElement): {
  width: string | number;
  height: string | number;
  maxWidth?: number;
} {
  const maxWidthFromStyle = parseMaxWidthPx(img.style.maxWidth);
  const widthFromStyle = img.style.width.trim();
  const heightFromStyle = img.style.height.trim();
  if (widthFromStyle) {
    const width = parseImageDimension(widthFromStyle, img.width);
    return {
      width,
      height: heightFromStyle
        ? parseImageDimension(heightFromStyle, img.height)
        : "auto",
      maxWidth: isPercentSize(width) ? undefined : maxWidthFromStyle,
    };
  }

  const widthAttr = img.getAttribute("width");
  const heightAttr = img.getAttribute("height");
  if (widthAttr) {
    const width = parseImageDimension(widthAttr, img.width);
    return {
      width,
      height: heightAttr
        ? parseImageDimension(heightAttr, img.height)
        : "auto",
      maxWidth: isPercentSize(width) ? undefined : maxWidthFromStyle,
    };
  }

  return {
    width: img.width || "100%",
    height: img.height || "auto",
    maxWidth: maxWidthFromStyle,
  };
}

function toCssSize(value: string | number): string {
  if (typeof value === "number") {
    return value > 0 ? `${value}px` : "";
  }
  if (value === "inherit" || value === "") {
    return "";
  }
  return String(value);
}

function $convertImageElement(domNode: Node): null | DOMConversionOutput {
  const img = domNode as HTMLImageElement;
  if (img.src.startsWith("file:///") || isGoogleDocCheckboxImg(img)) {
    return null;
  }
  const altText = img.alt;
  const src = img.src;
  const { width, height, maxWidth } = readImageDimensionsFromDom(img);
  const node = $createImageNode({ altText, height, src, width, maxWidth });
  return { node };
}

export type SerializedImageNode = Spread<
  {
    src: string;
    altText: string;
    maxWidth?: number;
    width?: number | string;
    height?: number | string;
  },
  SerializedLexicalNode
>;

export class ImageNode extends DecoratorNode<JSX.Element> {
  __src: string;
  __altText: string;
  __maxWidth?: number;
  __width: string | number;
  __height: string | number;

  static getType(): string {
    return "image";
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(
      node.__src,
      node.__altText,
      node.__maxWidth,
      node.__width,
      node.__height,
      node.__key
    );
  }

  static importJSON(serializedNode: SerializedImageNode): ImageNode {
    const { altText, height, width, maxWidth, src } = serializedNode;
    const node = $createImageNode({
      src,
      width,
      height,
      altText,
      maxWidth,
    });
    return node;
  }

  exportDOM(): DOMExportOutput {
    const element = document.createElement("img");
    element.setAttribute("src", this.__src);
    element.setAttribute("alt", this.__altText);

    const widthCss = toCssSize(this.__width);
    const heightCss = toCssSize(this.__height);
    if (widthCss) {
      element.style.width = widthCss;
    }
    if (heightCss) {
      element.style.height = heightCss;
    }
    if (this.__maxWidth != null && !isPercentSize(this.__width)) {
      element.style.maxWidth = `${this.__maxWidth}px`;
    }

    return { element };
  }

  static importDOM(): DOMConversionMap | null {
    return {
      img: () => ({ conversion: $convertImageElement, priority: 0 }),
    };
  }

  constructor(
    src: string,
    altText: string,
    maxWidth?: number,
    width?: string | number,
    height?: string | number,
    key?: NodeKey
  ) {
    super(key);
    this.__src = src;
    this.__altText = altText;
    this.__maxWidth = maxWidth;
    this.__width = width || "100%";
    this.__height = height || "auto";
  }

  exportJSON(): SerializedImageNode {
    return {
      altText: this.getAltText(),
      height: this.__height === "inherit" ? 0 : this.__height,
      maxWidth: this.__maxWidth,
      src: this.getSrc(),
      type: "image",
      version: 1,
      width: this.__width === "inherit" ? 0 : this.__width,
    };
  }

  setWidthAndHeight(
    width: string | number,
    height: string | number,
    maxWidth?: number
  ): void {
    const writable = this.getWritable();
    writable.__width = width;
    writable.__height = height;
    writable.__maxWidth = maxWidth;
  }

  setSrcAndAltText(src: string, altText: string): void {
    const writable = this.getWritable();
    writable.__src = src;
    writable.__altText = altText;
  }

  createDOM(config: EditorConfig): HTMLElement {
    const span = document.createElement("span");
    const theme = config.theme;
    const className = theme.image;
    if (className !== undefined) {
      span.className = className;
    }
    return span;
  }

  updateDOM(): false {
    return false;
  }

  getSrc(): string {
    return this.__src;
  }

  getAltText(): string {
    return this.__altText;
  }

  getSize(): [number | string, number | string, number | undefined] {
    return [this.__width, this.__height, this.__maxWidth];
  }

  decorate(): JSX.Element {
    return (
      <Suspense fallback={null}>
        <ImageComponent
          src={this.__src}
          altText={this.__altText}
          width={this.__width}
          height={this.__height}
          maxWidth={this.__maxWidth}
          nodeKey={this.getKey()}
          resizable={true}
        />
      </Suspense>
    );
  }
}

export function $createImageNode({
  altText,
  height,
  maxWidth,
  src,
  width,
  key,
}: ImagePayload): ImageNode {
  const resolvedWidth = width || "100%";
  const resolvedMaxWidth =
    maxWidth !== undefined
      ? maxWidth
      : isPercentSize(resolvedWidth)
      ? undefined
      : 1280;
  return $applyNodeReplacement(
    new ImageNode(src, altText, resolvedMaxWidth, resolvedWidth, height, key)
  );
}

export function $isImageNode(
  node: LexicalNode | null | undefined
): node is ImageNode {
  return node instanceof ImageNode;
}
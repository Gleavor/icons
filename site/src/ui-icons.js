// Interface icons used from script, taken from the Gleavor set itself (bold, or fill for the actions, as in index.html).
import checkCircleFill from "../../packages/core/assets/fill/check-circle-fill.svg?raw";
import copyFill from "../../packages/core/assets/fill/copy-fill.svg?raw";
import link from "../../packages/core/assets/bold/link-bold.svg?raw";
import caretDoubleLeft from "../../packages/core/assets/bold/caret-double-left-bold.svg?raw";
import caretDoubleRight from "../../packages/core/assets/bold/caret-double-right-bold.svg?raw";
import downloadFill from "../../packages/core/assets/fill/arrow-fat-lines-down-fill.svg?raw";

const wrap = (svg) => svg.replace(/^<svg[^>]*>/, '<svg class="gi" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">');

export const ui = {
  check: wrap(checkCircleFill),
  copy: wrap(copyFill),
  link: wrap(link),
  less: wrap(caretDoubleLeft),
  more: wrap(caretDoubleRight),
  download: wrap(downloadFill),
};

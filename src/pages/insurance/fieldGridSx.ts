import type { SxProps, Theme } from "@mui/material/styles";

/**
 * Field sizing copied verbatim from NewVisitorDialog in Visitor Management so
 * text fields, dropdowns, and date pickers all share the same 38px height.
 */
const FIELD_HEIGHT = 38;
const SINGLE_LINE_ROOT = ".MuiOutlinedInput-root:not(.MuiInputBase-multiline)";

export const fieldGridSx: SxProps<Theme> = {
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
  columnGap: "12px",
  rowGap: "16px",
  alignItems: "start",

  "& .MuiTextField-root, & .MuiAutocomplete-root, & .MuiFormControl-root": {
    width: "100%",
    minWidth: 0,
  },

  // Floating (shrunk) labels sit on the top border instead of floating above
  // it, so they can't overlap the field in the row above.
  "& .MuiInputLabel-root.MuiInputLabel-shrink": { top: 0 },

  [`& ${SINGLE_LINE_ROOT}`]: {
    height: FIELD_HEIGHT,
    minHeight: FIELD_HEIGHT,
    boxSizing: "border-box",
    alignItems: "center",
    padding: "0 !important",
  },
  [`& ${SINGLE_LINE_ROOT} .MuiInputBase-input`]: {
    height: "100%",
    boxSizing: "border-box",
    padding: "0 10px !important",
    textOverflow: "ellipsis",
  },
  // Match MUI X DatePicker v9 outlined container height with standard inputs.
  "& .MuiPickersOutlinedInput-root": {
    height: FIELD_HEIGHT,
    minHeight: FIELD_HEIGHT,
    boxSizing: "border-box",
    alignItems: "center",
  },
  "& .MuiPickersSectionList-root": {
    padding: "0 0 0 10px !important",
    fontSize: "12px",
  },
  // Dropdowns: keep the text clear of the arrow (and clear "x") icons.
  "& .MuiAutocomplete-hasPopupIcon .MuiAutocomplete-input": {
    paddingRight: "36px !important",
  },
  "& .MuiAutocomplete-hasPopupIcon.MuiAutocomplete-hasClearIcon .MuiAutocomplete-input": {
    paddingRight: "60px !important",
  },
  "& .MuiAutocomplete-endAdornment": { top: "50%", transform: "translateY(-50%)" },

  // Validation text sits under the box and never changes its height.
  "& .MuiFormHelperText-root": { margin: "2px 0 0", lineHeight: 1.2 },
};

/** Row spacing of the Vehicle Master form: grows with the screen height, 12px on short screens. */
export const VERTICAL_GAP = "clamp(12px, calc(10vh - 48px), 24px)";

/** Multi-line boxes start at the height of the other fields, as on the Vehicle Master form. */
export const MULTILINE_SX = { minHeight: FIELD_HEIGHT, paddingTop: "8px", paddingBottom: "8px" };

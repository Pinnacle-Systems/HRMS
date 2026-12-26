import { Box, Paper } from "@mui/material";

/** Stand-in for insurance master and configuration pages that are not built yet. */
export default function InsurancePlaceholderPage({ title }: { title: string }) {
  return (
    <Box className="p-1.5">
      <div className="mb-4 pr-10 sm:pr-0">
        <div className="!font-bold !text-gray-800 text-[12px]">{title}</div>
        <div className="text-gray-500 text-[12px]">Coverage Management</div>
      </div>
      <Paper variant="outlined" className="!rounded-md !bg-white px-2 py-8 text-center">
        <div className="text-[12px] text-gray-500">This page is not set up yet.</div>
      </Paper>
    </Box>
  );
}

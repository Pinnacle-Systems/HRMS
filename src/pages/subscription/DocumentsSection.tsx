import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@mui/material";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import DataState from "../../components/DataState";
import { useUI } from "../../context/Snackbar";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import { formatDate } from "../../utils/dateFormatter";
import { errorMessage, formatMoney, readDocuments, readTotal } from "./billingLogic";
import { Loaded, Panel } from "./parts";

const SIZE = 20;

export default function DocumentsSection() {
  const { showSnackbar } = useUI();
  const [page, setPage] = useState(0);
  const [downloading, setDownloading] = useState("");
  const query = useQuery({
    queryKey: ["billing", "documents", page],
    queryFn: () => subscriptionBillingService.getDocuments(page, SIZE),
    placeholderData: keepPreviousData,
  });
  const documents = readDocuments(query.data);
  const total = readTotal(query.data);
  // Without a server total, a full page means there may be more.
  const hasNext =
    total !== null && total > documents.length
      ? (page + 1) * SIZE < total
      : documents.length === SIZE;

  const download = async (id: string) => {
    setDownloading(id);
    try {
      await subscriptionBillingService.downloadDocument(id);
    } catch (error) {
      showSnackbar(errorMessage(error, "Unable to download the document."), "error");
    } finally {
      setDownloading("");
    }
  };

  return (
    <Panel title="Invoices and payment requests">
      <Loaded query={query}>
        {!documents.length ? (
          <DataState type="empty" compact title="No invoices or payment requests yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 font-medium">Document</th>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Amount</th>
                  <th className="py-2" aria-label="Download" />
                </tr>
              </thead>
              <tbody>
                {documents.map((doc, index) => (
                  <tr key={doc.id || index} className="border-b border-gray-100">
                    <td className="py-2 pr-3">
                      <span className="font-semibold text-gray-900">{doc.number}</span>
                      {doc.kind && <span className="block text-gray-500">{doc.kind}</span>}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDate(doc.date)}</td>
                    <td className="py-2 pr-3">{doc.status || "—"}</td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">
                      {formatMoney(doc.amount, doc.currency)}
                    </td>
                    <td className="py-2 text-right">
                      <Button
                        size="small"
                        startIcon={<DownloadOutlinedIcon />}
                        aria-label={`Download ${doc.number}`}
                        disabled={!doc.id || downloading === doc.id}
                        onClick={() => void download(doc.id)}
                      >
                        {downloading === doc.id ? "Downloading…" : "PDF"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(page > 0 || hasNext) && (
          <div className="flex justify-end items-center gap-2 mt-3">
            <Button size="small" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span className="text-xs text-gray-500">Page {page + 1}</span>
            <Button size="small" disabled={!hasNext} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        )}
      </Loaded>
    </Panel>
  );
}

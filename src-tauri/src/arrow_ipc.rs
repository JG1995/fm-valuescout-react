use arrow::ipc::writer::StreamWriter;
use arrow::record_batch::RecordBatch;

pub fn serialize_ipc(batch: &RecordBatch) -> Result<Vec<u8>, arrow::error::ArrowError> {
    let mut buffer = Vec::new();
    let mut writer = StreamWriter::try_new(&mut buffer, batch.schema().as_ref())?;
    writer.write(batch)?;
    writer.finish()?;
    Ok(buffer)
}

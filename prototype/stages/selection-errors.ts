/** A provider generation failure is distinct from a malformed client request. */
export function isGroqJSONGenerationFailure(response: {status:number; text:string}): boolean {
  if(response.status!==400)return false;
  try {
    const body=JSON.parse(response.text) as {error?:{code?:unknown;type?:unknown}};
    return body?.error?.code==='json_validate_failed'&&body.error.type==='invalid_request_error';
  } catch {return false;}
}

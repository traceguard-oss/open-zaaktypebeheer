import { useParams } from 'react-router';
import { InformatieObjectT, ZaaktypeInformatieRelatieT, ZaaktypeResolvedT } from '../types/types';
import { get, post } from '../api/api';
import { useEffect, useState } from 'react';
import { List } from '@maykin-ui/admin-ui/templates';
import { AttributeData, Outline, ucFirst } from '@maykin-ui/admin-ui';

type ZaakTypeEditViewRowT = {
  omschrijving: InformatieObjectT['omschrijving'];
  richting: ZaaktypeInformatieRelatieT['richting'];
  statustype: ZaaktypeInformatieRelatieT['statustype'];
  volgnummer: ZaaktypeInformatieRelatieT['volgnummer'];
  beginGeldigheid: InformatieObjectT['beginGeldigheid'];
  eindeGeldigheid: InformatieObjectT['eindeGeldigheid'];
  informatieobjecttypeUrl?: string;
  [index: string]: unknown;
};

const ZaaktypeEditView = () => {
  const params = useParams();
  const [selectedRows, setSelectedRows] = useState<ZaakTypeEditViewRowT[]>([]);

  const [zaaktype, setZaaktype] = useState<ZaaktypeResolvedT>();
  const [informatieObjectRows, setInformatieObjectRows] = useState<ZaakTypeEditViewRowT[]>([]);
  const [zaaktypeInformatieRelatieRows, setZaaktypeInformatieRelatieRows] = useState<
    ZaakTypeEditViewRowT[]
  >([]);
  const [errors, setErrors] = useState<string[]>();
  const [loading, setLoading] = useState(false);
  const objectList: ZaakTypeEditViewRowT[] = [
    ...informatieObjectRows,
    ...zaaktypeInformatieRelatieRows,
  ];

  useEffect(() => {
    setLoading(true);
    get(`catalogi/zaaktypen/${params.zaaktypeUuid}/`)
      .then((_zaaktype) => {
        setZaaktype(_zaaktype);
        setLoading(false);
      })
      .catch((e) => setErrors([e]))
      .finally(() => setLoading(false));
  }, [params]);

  useEffect(() => {
    if (!zaaktype) {
      return;
    }

    setErrors([]);
    setLoading(true);

    get(`catalogi/informatieobjecttypen/?catalogus=${zaaktype.catalogus}&status=alles`)
      .then((iots) => {
        const _informatieObjectRows = iots.map((i: InformatieObjectT) => ({
          omschrijving: i.omschrijving,
          richting: null,
          statustype: null,
          volgnummer: null,
          beginGeldigheid: i.beginGeldigheid,
          eindeGeldigheid: i.eindeGeldigheid,
          url: i.url,
        }));
        setInformatieObjectRows(_informatieObjectRows);
      })
      .catch((e) => setErrors([e]))
      .finally(() => setLoading(false));

    const _zaaktypeInformatieRelatieRows = zaaktype.informatieobjecttypen.map(
      (z) =>
        ({
          informatieobjecttypeUrl: z.url,
          ...z,
          ...z.informatieobjecttype,
        } as ZaakTypeEditViewRowT)
    );
    setZaaktypeInformatieRelatieRows(_zaaktypeInformatieRelatieRows);
  }, [zaaktype]);

  useEffect(() => {
    setSelectedRows(zaaktypeInformatieRelatieRows);
  }, [zaaktypeInformatieRelatieRows]);

  const handleSave = async () => {
    if (!zaaktype) {
      return;
    }

    setErrors([]);
    setLoading(true);

    const unSelectedRows = objectList.filter((i) => !selectedRows?.includes(i)) || [];
    const removedRows = unSelectedRows.filter((i) =>
      (zaaktypeInformatieRelatieRows || []).includes(i)
    );

    const initialRows = selectedRows.filter((r) => removedRows.includes(r));
    const addedRows = selectedRows.filter((r) => !initialRows.includes(r));
    const rows = [...initialRows, ...addedRows];

    const zaaktypeUrl = zaaktype.url;
    const relations = rows.map((i) => ({
      informatieobjecttype: i.informatieobjecttypeUrl || i.url,
      volgnummer: i.volgnummer,
      richting: i.richting,
      statustype: i.statustype,
      url: i.url,
      zaaktype: zaaktypeUrl,
    }));

    try {
      const response = await post('catalogi/zaaktype-informatieobjecttypen/', {
        zaaktypeUrl,
        relations,
      });

      if (response.status === 200) {
        const _zaaktype = await get(`catalogi/zaaktypen/${params.zaaktypeUuid}/`);
        setZaaktype(_zaaktype);
      }
    } catch (e) {
      // @ts-ignore
      const rows = e?.rawMessage as any;
      const messages = rows
        .map((errorPairs: Record<string, string>, rowIndex: number) =>
          Object.entries(errorPairs).map(
            ([key, val]) => `${ucFirst(key)} (${rowIndex + 1}): ${val}`
          )
        )
        .flatMap((e: string[]) => e);
      setErrors(messages);
    }

    setLoading(false);
  };

  return (
    <List
      errors={errors}
      fields={[
        'omschrijving',
        {
          editable: true,
          name: 'richting',
          type: 'string',
          options: [
            { label: 'Inkomend', value: 'inkomend' },
            { label: 'Uitgaand', value: 'uitgaand' },
            { label: 'Intern', value: 'intern' },
          ],
        },
        {
          editable: true,
          name: 'statustype',
          type: 'string',
          options:
            zaaktype?.statustypen.map((s) => ({ label: s.omschrijving, value: s.url })) || [],
        },
        { editable: true, name: 'volgnummer', type: 'number' },
        'beginGeldigheid',
        'eindeGeldigheid',
      ]}
      formProps={{
        labelSubmit: 'Opslaan',
        onSubmit: handleSave,
      }}
      selectable={true}
      selected={selectedRows as AttributeData[]}
      labelSelect="(de)selecteer rij"
      labelSelectAll="(de)selecteer {countPage} rijen"
      title={<>Bewerken{loading ? <Outline.ArrowPathIcon spin={true} /> : null}</>}
      loading={loading}
      objectList={(objectList || []) as AttributeData[]}
      onSelectionChange={(s) => setSelectedRows(s as ZaakTypeEditViewRowT[])}
      sort={true}
    />
  );
};

export default ZaaktypeEditView;

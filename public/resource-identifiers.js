// Only documented identifier fields are searchable. Avoid indexing arbitrary source payloads.
export function resourceIdentifiers(e) {
  if (Array.isArray(e.identifiers)) return e.identifiers;
  const fields=[
    e.f1dbSource?.identifier,e.f1dbSource?.kind,e.f1dbSource?.country,e.f1dbSource?.year,
    e.nycParkSource?.id,e.nycParkSource?.borough,e.nycParkSource?.category,
    e.nycSportSource?.id,e.nycSportSource?.borough,e.nycSportSource?.activities?.join(' '),
    e.ngaSource?.id,e.ngaSource?.uuid,e.ngaSource?.artist,e.ngaSource?.classification,
    e.nrhpSource?.reference,e.nrhpSource?.state,e.nrhpSource?.county,e.nrhpSource?.category,
    e.planetaryNameSource?.id,e.planetaryNameSource?.target,e.planetaryNameSource?.featureType,
    e.ukBillSource?.id,e.ukBillSource?.stage,e.ukBillSource?.house,
    e.firebaseSource?.group,e.firebaseSource?.artifact,e.firebaseSource?.latest,
    e.googleAndroidSource?.group,e.googleAndroidSource?.artifact,e.googleAndroidSource?.latest,
    e.androidxSource?.group,e.androidxSource?.artifact,e.androidxSource?.latest,
    e.mitOcwSource?.id,...(e.mitOcwSource?.topics || []),...(e.mitOcwSource?.features || []),
    e.openStaxSource?.slug,...(e.openStaxSource?.subjects || []),...(e.openStaxSource?.categories || []),
    e.wordpressThemeSource?.slug,e.wordpressThemeSource?.version,
    e.obsidianSource?.id,e.obsidianSource?.repo,
    e.wordpressSource?.slug,e.wordpressSource?.version,...(e.wordpressSource?.tags || []),
    e.smithsonianSource?.recordId,e.smithsonianSource?.unit,e.smithsonianSource?.collection,
    e.googleFontsSource?.family,e.googleFontsSource?.category,e.googleFontsSource?.license,...(e.googleFontsSource?.subsets || []),
    e.indiaPostSource?.pin,...(e.indiaPostSource?.states || []),...(e.indiaPostSource?.districts || []),
    e.homeAssistantSource?.slug,e.homeAssistantSource?.iotClass,...(e.homeAssistantSource?.categories || []),
    e.openVsxSource?.namespace,e.openVsxSource?.name,e.openVsxSource?.version,
    e.pypiSource?.name,
    e.wbCountrySource?.code,e.wbCountrySource?.region,e.wbCountrySource?.income,
    e.usgsReportSource?.id,e.usgsReportSource?.doi,e.usgsReportSource?.series,
    e.izzySource?.package,e.izzySource?.version,e.izzySource?.license,...(e.izzySource?.categories || []),
    e.jplSource?.spkid,e.jplSource?.name,e.jplSource?.orbitClass,
    e.clevelandSource?.accession,e.clevelandSource?.kind,e.clevelandSource?.date,e.clevelandSource?.license,
    e.openFootballSource?.path,e.openFootballSource?.license,
    e.npmSource?.name,e.npmSource?.version,e.npmSource?.license,e.ianaSource?.template,e.huggingFaceSource?.name,e.huggingFaceSource?.task,e.huggingFaceSource?.license,e.socrataSource?.id,e.socrataSource?.publisher,e.goModuleSource?.path,e.goModuleSource?.version,e.memberSource?.id,e.memberSource?.location,e.funderSource?.id,e.funderSource?.location,
    ...(e.crateSource?.categories || []),e.crateSource?.version,e.crateSource?.license,
    e.uniprotSource?.accession,e.meshSource?.ui,e.nvdSource?.id,e.mcpRegistrySource?.name,e.mcpRegistrySource?.version,e.fdcBrandedSource?.gtin,e.fdcBrandedSource?.fdcId,
    e.airportSource?.iata,e.airportSource?.icao,
    e.crossrefSource?.doi,e.dataciteSource?.doi,e.clinicalTrialSource?.id,e.rorSource?.id,
    e.rfcSource?.number != null ? 'RFC '+e.rfcSource.number : null,
    e.gutenbergSource?.id != null ? 'Gutenberg '+e.gutenbergSource.id : null,
    e.openLibrarySource?.work,e.openLibraryDumpSource?.work,e.openAlexSource?.id,e.openAlexSource?.field,e.openAlexSource?.subfield,
    e.openAlexJournalSource?.id,e.openAlexJournalSource?.issn,e.openAlexIndexJournalSource?.id,e.openAlexIndexJournalSource?.issn,e.debianSource?.sourcePackage,
    e.crateSource?.name,e.wikidataEntitySource?.id,e.wikiPageSource?.title,e.fdroidSource?.package,e.eiaSource?.id,e.usCodeSource?.identifier,e.musicbrainzSource?.id,e.cranSource?.name,e.unescoHeritageSource?.id,e.articSource?.id,e.apisGuruSource?.key,e.homebrewSource?.token,e.mozillaAddonSource?.slug,e.godotAssetSource?.id,e.openAlexWorkSource?.id,e.openAlexWorkSource?.doi,e.crossrefLicenseSource?.doi,e.worldBankSource?.code,e.worldBankCatalogSource?.code,e.worldBankProjectSource?.id,
    e.geoNamesSource?.id,e.gbifSource?.key,e.usgsSource?.id,e.glottologSource?.code
  ];
  return [...new Set(fields.filter(v => (typeof v==='string' || typeof v==='number') &&
    String(v).length>0 && String(v).length<=120).map(String))];
}
